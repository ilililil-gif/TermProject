package fitting.ai;

import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import fitting.catalog.ImageProxyService;
import fitting.catalog.ProxiedImage;
import fitting.outfit.Outfit;
import fitting.outfit.OutfitItem;
import fitting.outfit.OutfitService;
import fitting.user.User;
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
 * not be used up (429), then the item pictures are collected (400/502) and the model is called (502 on failure). Only a
 * successful picture counts against the limit, and it is not stored anywhere: it goes back to the caller once.
 * Not transactional on purpose: a 60 second HTTP call must not hold a database transaction.
 */
@Service
public class AiPreviewService {

	private static final Logger log = LoggerFactory.getLogger(AiPreviewService.class);

	static final String PROMPT = "Create one realistic, full-body, front-facing product photo of a single plain white "
			+ "faceless store mannequin (not a person: no face, no hair, no skin) standing upright. The background must "
			+ "be pure, solid white with nothing else in it: no floor line, props, shadows or scenery, only soft even "
			+ "studio light. The mannequin must wear exactly the garments shown in the attached product pictures, each "
			+ "labeled TOP, BOTTOM or SHOES. Keep every item's shape, color, pattern and length faithful to its picture. "
			+ "Keep the whole mannequin in frame, head to feet. Do not add any other clothing, accessories, text or logos.";

	private final OutfitService outfits;
	private final GeminiImageClient gemini;
	private final GeminiProperties properties;
	private final ImageProxyService imageProxy;
	private final AiPreviewRepository previews;
	private final Clock clock;

	public AiPreviewService(OutfitService outfits, GeminiImageClient gemini, GeminiProperties properties,
			ImageProxyService imageProxy, AiPreviewRepository previews, Clock clock) {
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

	public AiPreviewResponse preview(User actor, Long outfitId) {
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

		log.info("AI preview started: outfit={} items={}", outfitId, outfit.getItems().size());
		List<GeminiImageClient.InputImage> images = outfit.getItems().stream()
				.sorted(Comparator.comparing(OutfitItem::getCategory)).map(this::load).toList();
		GeminiImageClient.GeneratedImage generated = gemini.generate(PROMPT, images);

		previews.save(new AiPreview(actor.getId(), Instant.now(clock)));
		return new AiPreviewResponse(generated.mimeType(), Base64.getEncoder().encodeToString(generated.bytes()),
				remainingBefore - 1);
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
