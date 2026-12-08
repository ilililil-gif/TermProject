package fitting.ai;

import fitting.outfit.OutfitItem.Category;
import java.util.Map;
import java.util.Arrays;
import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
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
import fitting.common.ApiException.QuotaExceededException;
import fitting.common.ApiException.UnavailableException;
import fitting.common.ApiException.ValidationException;
import fitting.ai.GeminiImageClient.GeminiProperties;

/**
 * Makes a realistic picture of an outfit with the Gemini image model. Order of checks: the outfit must be visible to
 * the user (404), the feature must be configured (503), the outfit must have items (409), the user's daily limit must
 * not be used up (429), measurements must exist (404 for a body that is not the
 * caller's, 400 for one with nothing in it) if the caller picked a body, then the item pictures are collected (400/502) and the model is called (502 on failure). Only a
 * successful picture counts against the limit. A picture made on a saved body is also kept for the caller (AiPicture);
 * a mannequin picture is not stored and goes back to the caller once.
 * Not transactional on purpose: a 60 second HTTP call must not hold a database transaction.
 */
@Service
public class AiPreviewService {

	private static final Logger log = LoggerFactory.getLogger(AiPreviewService.class);

	static final String PROMPT = "Create one realistic, full-body, front-facing product photo of a single plain white "
			+ "faceless store mannequin (not a person: no face, no hair, no skin) standing upright. The background must "
			+ "be pure, solid white with nothing else in it: no floor line, props, shadows or scenery, only soft even "
			+ "studio light. The mannequin must wear exactly the garments shown in the attached product pictures, each "
			+ "labeled TOP, BOTTOM, SHOES or ACCESSORY (worn or carried where it belongs). Keep every item's shape, color, pattern and length faithful to its picture. "
			+ "Keep the whole mannequin in frame, head to feet. Do not add any other clothing, accessories, text or logos.";

	/** Used instead of PROMPT when the caller asks for their own proportions. %s: colour, then the measurements. */
	private static final String BODY_PROMPT = "Create one realistic, full-body, front-facing product photo of a single "
			+ "faceless, featureless human-shaped figure in one solid matte %s color (an abstract body form, not a real "
			+ "person: no face, no hair, no skin) standing upright. Shape the figure to these body measurements, keeping "
			+ "the proportions true to them even if they differ from a typical fashion mannequin: %s. The background "
			+ "must be pure, solid white with nothing else in it: no floor line, props or scenery; use soft studio light "
			+ "so the figure stays clearly visible. The figure must wear exactly the garments shown in the attached "
			+ "product pictures, each labeled TOP, BOTTOM, SHOES or ACCESSORY (worn or carried where it belongs). Keep every item's shape, color, pattern and length "
			+ "faithful to its picture. Keep the whole figure in frame, head to feet. Do not add any other clothing, "
			+ "accessories, text or logos.";

	/** What the figure wears where the outfit left a kind of clothing open: plain, so the picked clothes stand out. */
	private static final Map<Category, String> BASICS = Map.of(
			Category.TOP, "a plain white short-sleeved T-shirt",
			Category.BOTTOM, "plain black full-length trousers",
			Category.SHOES, "plain white sneakers");

	private final OutfitService outfits;
	private final BodyService bodies;
	private final GeminiImageClient gemini;
	private final GeminiProperties properties;
	private final ImageProxyService imageProxy;
	private final AiPreviewRepository previews;
	private final Clock clock;
	private final AiPictureRepository pictures;

	public AiPreviewService(OutfitService outfits, GeminiImageClient gemini, GeminiProperties properties,
			ImageProxyService imageProxy, AiPreviewRepository previews, Clock clock, BodyService bodies, AiPictureRepository pictures) {
		this.pictures = pictures;
		this.bodies = bodies;
		this.outfits = outfits;
		this.gemini = gemini;
		this.properties = properties;
		this.imageProxy = imageProxy;
		this.previews = previews;
		this.clock = clock;
	}

	public AiStatusResponse status(User actor) {
		int limit = properties.dailyLimit();
		return new AiStatusResponse(properties.isConfigured(), limit, remaining(actor, limit));
	}

	public AiPreviewResponse preview(User actor, Long outfitId, AiPreviewRequest request) {
		Outfit outfit = outfits.getVisible(actor, outfitId);
		if (!properties.isConfigured()) {
			throw new UnavailableException("AI 합성은 이 서버에서 사용할 수 없습니다.");
		}
		if (outfit.getItems().isEmpty()) {
			throw new InvalidStateException("옷이 없는 코디는 AI 합성을 할 수 없습니다.");
		}
		int limit = properties.dailyLimit();
		int remainingBefore = remaining(actor, limit);
		if (remainingBefore <= 0) {
			throw new QuotaExceededException("오늘의 AI 합성 횟수(" + limit + "회)를 모두 사용했습니다.");
		}

		// The caller's own body (not the outfit owner's); null means the mannequin.
		FigureResponse figure = request == null || request.bodyId() == null ? null : bodies.get(actor, request.bodyId());
		String prompt = (figure == null ? PROMPT : prompt(figure.body(), request.color())) + basics(outfit);

		log.info("AI preview started: outfit={} items={}", outfitId, outfit.getItems().size());
		List<GeminiImageClient.InputImage> images = outfit.getItems().stream()
				.sorted(Comparator.comparing(OutfitItem::getCategory)).map(this::load).toList();
		GeminiImageClient.GeneratedImage generated = gemini.generate(prompt, images);

		previews.save(new AiPreview(actor.getId(), Instant.now(clock)));
		boolean saved = figure != null && keep(actor, outfit, figure.name(), generated);
		return new AiPreviewResponse(generated.mimeType(), Base64.getEncoder().encodeToString(generated.bytes()),
				remainingBefore - 1, saved);
	}

	/** A failure to store must not lose a picture that was already paid for, so it is only logged. */
	private boolean keep(User actor, Outfit outfit, String bodyName,
			GeminiImageClient.GeneratedImage generated) {
		try {
			pictures.save(new AiPicture(actor.getId(), outfit.getId(), outfit.getTitle(), bodyName,
					generated.mimeType(),
					generated.bytes(), Instant.now(clock)));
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
		if (body.isEmpty()) {
			throw new ValidationException("선택한 체형에 저장한 치수가 없습니다.");
		}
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

	private int remaining(User actor, int limit) {
		Instant startOfDay = LocalDate.now(clock).atStartOfDay(clock.getZone()).toInstant();
		long used = previews.countByUserIdAndCreatedAtGreaterThanEqual(actor.getId(), startOfDay);
		return (int) Math.max(0, limit - used);
	}

	/** Bundled demo pictures come from the classpath (names are restricted), everything else goes through the safe proxy. */
	private GeminiImageClient.InputImage load(OutfitItem item) {
		String label = item.getCategory().name();
		String url = item.getImageUrl();
		if (url.startsWith("/demo/")) {
			String name = url.substring("/demo/".length());
			if (!name.matches("[A-Za-z0-9_-]+\\.png")) {
				throw new ValidationException("지원하지 않는 이미지 주소입니다.");
			}
			try {
				return new GeminiImageClient.InputImage(label,
						new ClassPathResource("static/demo/" + name).getContentAsByteArray(), "image/png");
			} catch (IOException e) {
				throw new ValidationException("이미지를 찾을 수 없습니다.");
			}
		}
		ProxiedImage image = imageProxy.fetch(url);
		return new GeminiImageClient.InputImage(label, image.bytes(), image.contentType());
	}
}
