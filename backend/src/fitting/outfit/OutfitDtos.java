package fitting.outfit;

import java.time.Instant;
import java.util.List;
import fitting.outfit.Outfit.OutfitStatus;
import fitting.outfit.OutfitItem.Category;

/** What the outfit endpoints receive and send back. */
public final class OutfitDtos {

	private OutfitDtos() {
	}

	public record OutfitRequest(String title, List<OutfitItemRequest> items, List<Season> seasons,
			List<Style> styles, List<Gender> genders) {

		/** An outfit without any tags. */
		public OutfitRequest(String title, List<OutfitItemRequest> items) {
			this(title, items, null, null, null);
		}
	}

	public record TagsRequest(List<Season> seasons, List<Style> styles, List<Gender> genders) {
	}

	/**
	 * x, y (0..1) and scale (0.05..2) are a placement kept for compatibility: the screens no longer draw the outfit on a
	 * mannequin, so clients send fixed defaults.
	 */
	public record OutfitItemRequest(Category category, String title, String imageUrl, String linkUrl, Integer price,
			double x, double y, double scale) {
	}

	public record OutfitResponse(Long id, String title, OutfitStatus status, Long ownerId, String ownerName,
			List<OutfitItemResponse> items, long likeCount, boolean likedByMe, boolean hiddenByAdmin,
			boolean copied, Instant createdAt, List<Season> seasons, List<Style> styles,
			List<Gender> genders) {

		public static OutfitResponse from(Outfit outfit, long likeCount, boolean likedByMe) {
			return new OutfitResponse(outfit.getId(), outfit.getTitle(), outfit.getStatus(), outfit.getOwner().getId(),
					outfit.getOwner().getNickname(), outfit.getItems().stream().map(OutfitItemResponse::from).toList(),
					likeCount, likedByMe, outfit.isHiddenByAdmin(), outfit.isCopy(), outfit.getCreatedAt(),
					outfit.getSeasons(), outfit.getStyles(), outfit.getGenders());
		}
	}

	public record OutfitItemResponse(Long id, Category category, String title, String imageUrl, String linkUrl,
			Integer price, double x, double y, double scale) {

		public static OutfitItemResponse from(OutfitItem item) {
			return new OutfitItemResponse(item.getId(), item.getCategory(), item.getTitle(), item.getImageUrl(),
					item.getLinkUrl(), item.getPrice(), item.getX(), item.getY(), item.getScale());
		}
	}
}
