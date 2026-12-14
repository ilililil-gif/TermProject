package fitting.ai;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import fitting.ai.GeminiImageClient.GeminiProperties;
import fitting.catalog.ImageProxyService;
import fitting.catalog.ProxiedImage;
import fitting.common.ApiException.NotFoundException;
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

	static final int MAX_KEPT = 50;

	private final GeminiImageClient gemini;
	private final GeminiProperties properties;
	private final ImageProxyService imageProxy;
	private final AiQuota quota;
	private final CutoutRepository cutouts;
	private final Clock clock;

	public CutoutService(GeminiImageClient gemini, GeminiProperties properties, ImageProxyService imageProxy,
			AiQuota quota, CutoutRepository cutouts, Clock clock) {
		this.gemini = gemini;
		this.properties = properties;
		this.imageProxy = imageProxy;
		this.quota = quota;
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
		// Cut-outs no outfit shows are only kept for the newest ones, so the table does not grow without end.
		List<Long> made = cutouts.idsNewestFirst(actor.getId());
		if (made.size() > MAX_KEPT) {
			cutouts.deleteUnused(made.subList(MAX_KEPT, made.size()));
		}
		AiPreview reservation = quota.reserve(actor.getId());
		try {
			ProxiedImage source = imageProxy.fetch(imageUrl);
			var generated = gemini.generate(PROMPT.formatted(kind(category)),
					List.of(new GeminiImageClient.InputImage("PHOTO", source.bytes(), source.contentType())));
			Cutout saved = cutouts.save(new Cutout(actor.getId(), BackgroundRemover.cutOut(generated.bytes()), Instant.now(clock)));
			return "/api/cutouts/" + saved.ref();
		} catch (RuntimeException e) {
			quota.release(reservation); // only a picture that was made counts
			throw e;
		}
	}

	/** The picture at /api/cutouts/{ref}. A number only finds a picture made before there were codes. */
	@Transactional(readOnly = true)
	public byte[] picture(String ref) {
		Optional<Cutout> found = ref.matches("[0-9]{1,18}")
				? cutouts.findById(Long.parseLong(ref)).filter(cutout -> cutout.getCode() == null)
				: cutouts.findByCode(ref);
		return found.orElseThrow(() -> new NotFoundException("이미지를 찾을 수 없습니다.")).getPicture();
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
