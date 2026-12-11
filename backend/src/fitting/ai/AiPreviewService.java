package fitting.ai;

import fitting.outfit.OutfitItem.Category;
import java.util.Map;
import java.util.Arrays;
import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import fitting.catalog.ImageProxyService;
import fitting.catalog.ProxiedImage;
import fitting.outfit.Outfit;
import fitting.outfit.OutfitItem;
import fitting.outfit.OutfitService;
import fitting.user.BodyDto;
import fitting.user.BodyService;
import fitting.user.BodyType;
import fitting.user.FigureDtos.FigureResponse;
import fitting.user.User;
import fitting.ai.AiDtos.AiPreviewRequest;
import fitting.ai.AiDtos.AiPreviewResponse;
import fitting.ai.AiDtos.AiStatusResponse;
import fitting.common.ApiException.InvalidStateException;
import fitting.common.ApiException.UnavailableException;
import fitting.common.ApiException.ValidationException;
import fitting.ai.GeminiImageClient.GeminiProperties;

/**
 * Makes a realistic picture of an outfit with the Gemini image model. Order of checks: the outfit must be visible to
 * the user (404), the feature must be configured (503), the outfit must have items (409), the user's daily limit must
 * not be used up (429), measurements must exist (404 for a body that is not the
 * caller's, 400 for one with nothing in it) if the caller picked a body, then the item pictures are collected (400/502) and the model is called (502 on failure). Only a
 * successful picture counts against the limit. Every picture is also kept for the caller (AiPicture); one made without a
 * saved body (average proportions) is listed as "평균 남성", "평균 여성" or "평균 체형".
 * Not transactional on purpose: a 60 second HTTP call must not hold a database transaction.
 */
@Service
public class AiPreviewService {

	private static final Logger log = LoggerFactory.getLogger(AiPreviewService.class);

	/** A user keeps this many pictures; the oldest go first, so the table does not grow without end. */
	static final int MAX_KEPT_PICTURES = 30;

	/** The picture asked of the model. %s: colour, then the measurements (those not entered are filled with averages). */
	private static final String BODY_PROMPT = "Create one realistic, full-body, front-facing product photo of a single "
			+ "plain faceless store mannequin in one solid matte %s color (not a real person: no face, no hair, no "
			+ "skin) standing upright. Shape the figure to these body measurements, keeping "
			+ "the proportions true to them even if they differ from a typical fashion mannequin: %s. The first attached "
			+ "picture, labeled BODY SHAPE, is a flat silhouette drawn to scale from these measurements: copy its "
			+ "proportions exactly (overall length against width, shoulder, chest, waist and hip widths, leg length, arm length "
			+ "and thickness) and use it for the body shape only, not for its background or its flat look. The background "
			+ "must be pure, solid white with nothing else in it: no floor line, props or scenery; use soft studio light "
			+ "so the figure stays clearly visible. The figure must wear exactly the garments shown in the attached "
			+ "product pictures, each labeled TOP, BOTTOM, SHOES or ACCESSORY (worn or carried where it belongs). Keep every item's shape, color, pattern and length "
			+ "faithful to its picture. Keep the whole figure in frame, head to feet. Do not add any other clothing, "
			+ "accessories, text or logos.";

	/** Without a saved body: about the average height and weight of Korean adults (men and women together, or one). */
	private static final BodyDto KOREAN_AVERAGE = new BodyDto(166.0, 65.0, null, null, null, null, null, null, null, null, null);
	private static final BodyDto KOREAN_MALE = new BodyDto(172.0, 74.0, null, null, null, null, null, null, null, null, BodyType.MALE);
	private static final BodyDto KOREAN_FEMALE = new BodyDto(160.0, 57.0, null, null, null, null, null, null, null, null, BodyType.FEMALE);

	/** What the pictures list shows for a picture made without a saved body. */
	private static String averageName(BodyType type) {
		return type == null ? "평균 체형" : type == BodyType.MALE ? "평균 남성" : "평균 여성";
	}

	private static BodyDto average(BodyType type) {
		if (type == null) {
			return KOREAN_AVERAGE;
		}
		return type == BodyType.MALE ? KOREAN_MALE : KOREAN_FEMALE;
	}

	/** What the figure wears where the outfit left a kind of clothing open: plain, so the picked clothes stand out. */
	private static final Map<Category, String> BASICS = Map.of(
			Category.TOP, "a plain white short-sleeved T-shirt",
			Category.BOTTOM, "plain blue denim jeans",
			Category.SHOES, "plain white sneakers");

	private final OutfitService outfits;
	private final BodyService bodies;
	private final GeminiImageClient gemini;
	private final GeminiProperties properties;
	private final ImageProxyService imageProxy;
	private final AiQuota quota;
	private final Clock clock;
	private final AiPictureRepository pictures;
	private final CutoutService cutoutService;

	public AiPreviewService(OutfitService outfits, GeminiImageClient gemini, GeminiProperties properties,
			ImageProxyService imageProxy, AiQuota quota, Clock clock, BodyService bodies, AiPictureRepository pictures, CutoutService cutoutService) {
		this.cutoutService = cutoutService;
		this.pictures = pictures;
		this.bodies = bodies;
		this.outfits = outfits;
		this.gemini = gemini;
		this.properties = properties;
		this.imageProxy = imageProxy;
		this.quota = quota;
		this.clock = clock;
	}

	public AiStatusResponse status(User actor) {
		return new AiStatusResponse(properties.isConfigured(), properties.dailyLimit(), quota.remaining(actor.getId()));
	}

	public AiPreviewResponse preview(User actor, Long outfitId, AiPreviewRequest request) {
		Outfit outfit = outfits.getVisible(actor, outfitId);
		if (!properties.isConfigured()) {
			throw new UnavailableException("AI 체형 피팅은 이 서버에서 사용할 수 없습니다.");
		}
		if (outfit.getItems().isEmpty()) {
			throw new InvalidStateException("옷이 없는 코디는 AI 체형 피팅을 할 수 없습니다.");
		}
		AiPreview reservation = quota.reserve(actor.getId());
		try {
			return makePicture(actor, outfit, request);
		} catch (RuntimeException e) {
			quota.release(reservation); // only a picture that was made counts
			throw e;
		}
	}

	private AiPreviewResponse makePicture(User actor, Outfit outfit, AiPreviewRequest request) {
		// The caller's own body (not the outfit owner's); without one the mannequin has average proportions.
		FigureResponse figure = request == null || request.bodyId() == null ? null : bodies.get(actor, request.bodyId());
		BodyDto body = BodySilhouette.filled(figure != null ? figure.body() : average(request == null ? null : request.average()));
		String color = request == null ? null : request.color();
		String prompt = prompt(body, color) + basics(outfit);

		log.info("AI preview started: outfit={} items={}", outfit.getId(), outfit.getItems().size());
		List<GeminiImageClient.InputImage> images = new ArrayList<>();
		images.add(new GeminiImageClient.InputImage("BODY SHAPE (proportions only)",
				BodySilhouette.png(body, "black".equals(color)), "image/png"));
		outfit.getItems().stream().sorted(Comparator.comparing(OutfitItem::getCategory)).map(this::load)
				.forEach(images::add);
		GeminiImageClient.GeneratedImage generated = gemini.generate(prompt, images);

		String bodyName = figure != null ? figure.name() : averageName(request == null ? null : request.average());
		boolean saved = keep(actor, outfit, bodyName, generated);
		return new AiPreviewResponse(generated.mimeType(), Base64.getEncoder().encodeToString(generated.bytes()),
				quota.remaining(actor.getId()), saved);
	}

	/** A failure to store must not lose a picture that was already paid for, so it is only logged. */
	private boolean keep(User actor, Outfit outfit, String bodyName,
			GeminiImageClient.GeneratedImage generated) {
		try {
			pictures.save(new AiPicture(actor.getId(), outfit.getId(), outfit.getTitle(), bodyName,
					generated.mimeType(),
					generated.bytes(), Instant.now(clock)));
			List<Long> kept = pictures.idsNewestFirst(actor.getId());
			if (kept.size() > MAX_KEPT_PICTURES) {
				pictures.deleteAllById(kept.subList(MAX_KEPT_PICTURES, kept.size()));
			}
			return true;
		} catch (RuntimeException e) {
			log.warn("AI picture could not be stored: outfit={}", outfit.getId(), e);
			return false;
		}
	}

	/** Empty when every kind was picked. */
	private static String basics(Outfit outfit) {
		List<String> missing = Arrays.stream(Category.values())
				.filter(BASICS::containsKey).filter(c -> outfit.getItems().stream().noneMatch(i -> i.getCategory() == c)).map(BASICS::get).toList();
		return missing.isEmpty() ? ""
				: " One exception to that: no picture is attached for some parts, so do not leave them bare; also dress it "
						+ "in " + String.join(" and ", missing) + ", with no pattern or logo.";
	}

	/**
	 * Only checked numbers and the body type from the database reach the model; nothing the client typed, the body's name
	 * included, is put into the prompt.
	 */
	private static String prompt(BodyDto body, String wantedColor) {
		List<String> parts = new ArrayList<>();
		if (body.type() != null) {
			parts.add(body.type() == BodyType.MALE ? "male-typical build" : "female-typical build");
		}
		add(parts, "height", body.height(), "cm");
		add(parts, "weight", body.weight(), "kg");
		add(parts, "shoulder width", body.shoulder(), "cm");
		add(parts, "waist circumference", body.waist(), "cm");
		add(parts, "hip circumference", body.hip(), "cm");
		add(parts, "inseam (crotch to floor)", body.leg(), "cm");
		add(parts, "chest circumference", body.chest(), "cm");
		add(parts, "arm length (shoulder to wrist)", body.arm(), "cm");
		add(parts, "thigh circumference", body.thigh(), "cm");
		add(parts, "back length (base of neck to waist)", body.torso(), "cm");
		String color = "black".equals(wantedColor) ? "black" : "white";
		return BODY_PROMPT.formatted(color, String.join(", ", parts));
	}

	private static void add(List<String> parts, String name, Double value, String unit) {
		if (value != null) {
			parts.add(String.format(Locale.ROOT, "%s %.1f %s", name, value, unit));
		}
	}

	/** Bundled demo pictures come from the classpath (names are restricted), everything else goes through the safe proxy. */
	private GeminiImageClient.InputImage load(OutfitItem item) {
		String label = item.getCategory().name();
		String url = item.getImageUrl();
		if (url.startsWith("/demo/")) {
			String name = url.substring("/demo/".length());
			if (!name.matches("[A-Za-z0-9_-]+\\.(png|webp)")) {
				throw new ValidationException("지원하지 않는 이미지 주소입니다.");
			}
			String mimeType = name.endsWith(".webp") ? "image/webp" : "image/png";
			try {
				return new GeminiImageClient.InputImage(label,
						new ClassPathResource("static/demo/" + name).getContentAsByteArray(), mimeType);
			} catch (IOException e) {
				throw new ValidationException("이미지를 찾을 수 없습니다.");
			}
		}
		if (url.matches("/api/cutouts/[0-9]{1,18}")) {
			return new GeminiImageClient.InputImage(label,
					cutoutService.picture(Long.parseLong(url.substring("/api/cutouts/".length()))), "image/png");
		}
		ProxiedImage image = imageProxy.fetch(url);
		return new GeminiImageClient.InputImage(label, image.bytes(), image.contentType());
	}
}
