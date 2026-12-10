package fitting.ai;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Service;

import fitting.ai.GeminiImageClient.GeminiProperties;
import fitting.catalog.ImageProxyService;
import fitting.catalog.ProxiedImage;
import fitting.common.ApiException.NotFoundException;
import fitting.common.ApiException.QuotaExceededException;
import fitting.common.ApiException.UnavailableException;
import fitting.common.ApiException.ValidationException;
import fitting.outfit.OutfitItem.Category;
import fitting.user.User;

/**
 * Cuts the garment of one kind out of a photo that may show a whole person: the model keeps only that kind on a white
 * background, the white is then made transparent. It counts against the same daily limit as the previews. Only a
 * https address that the safe image proxy accepts is fetched.
 */
@Service
public class CutoutService {

	static final String PROMPT = "The attached photo may show a person or several garments. Create one product picture "
			+ "that shows ONLY the %s from it, exactly as it looks in the photo (same shape, color, pattern, length and "
			+ "details), laid out flat and complete, front view, centered, fully inside the frame. Remove the person, "
			+ "the body, every other piece of clothing and every accessory, and fill any part of the garment that was "
			+ "hidden in a natural way. The background must be pure, solid white (#FFFFFF) with nothing else: no "
			+ "shadows, no floor, no text, no logos that are not on the garment.";

	private final GeminiImageClient gemini;
	private final GeminiProperties properties;
	private final ImageProxyService imageProxy;
	private final AiPreviewRepository previews;
	private final CutoutRepository cutouts;
	private final Clock clock;

	public CutoutService(GeminiImageClient gemini, GeminiProperties properties, ImageProxyService imageProxy,
			AiPreviewRepository previews, CutoutRepository cutouts, Clock clock) {
		this.gemini = gemini;
		this.properties = properties;
		this.imageProxy = imageProxy;
		this.previews = previews;
		this.cutouts = cutouts;
		this.clock = clock;
	}

	/** The path the new picture can be loaded from. */
	public String make(User actor, String imageUrl, Category category) {
		if (!properties.isConfigured()) {
			throw new UnavailableException("AI 체형 피팅은 이 서버에서 사용할 수 없습니다.");
		}
		if (category == null) {
			throw new ValidationException("옷의 종류가 필요합니다.");
		}
		if (imageUrl == null || !imageUrl.startsWith("https://")) {
			throw new ValidationException("이미지 주소는 https 주소여야 합니다.");
		}
		int limit = properties.dailyLimit();
		Instant startOfDay = LocalDate.now(clock).atStartOfDay(clock.getZone()).toInstant();
		if (previews.countByUserIdAndCreatedAtGreaterThanEqual(actor.getId(), startOfDay) >= limit) {
			throw new QuotaExceededException("오늘의 AI 체형 피팅 횟수(" + limit + "회)를 모두 사용했습니다.");
		}
		ProxiedImage source = imageProxy.fetch(imageUrl);
		var generated = gemini.generate(PROMPT.formatted(kind(category)),
				List.of(new GeminiImageClient.InputImage("PHOTO", source.bytes(), source.contentType())));
		previews.save(new AiPreview(actor.getId(), Instant.now(clock)));
		Cutout saved = cutouts.save(new Cutout(actor.getId(), BackgroundRemover.cutOut(generated.bytes()), Instant.now(clock)));
		return "/api/cutouts/" + saved.getId();
	}

	public byte[] picture(Long id) {
		return cutouts.findById(id).orElseThrow(() -> new NotFoundException("이미지를 찾을 수 없습니다.")).getPicture();
	}

	private static String kind(Category category) {
		return switch (category) {
			case TOP -> "top (shirt, sweater, jacket or other upper-body garment)";
			case BOTTOM -> "bottoms (pants, skirt or shorts)";
			case SHOES -> "pair of shoes";
			case ACCESSORY -> "accessory (bag, hat, jewelry or similar)";
		};
	}
}
