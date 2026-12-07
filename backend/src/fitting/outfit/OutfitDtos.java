package fitting.outfit;

import java.time.Instant;
import java.util.List;
import fitting.outfit.Outfit.OutfitStatus;
import fitting.outfit.OutfitItem.Category;

/** What the outfit endpoints receive and send back. */
public final class OutfitDtos {

	private OutfitDtos() {
	}

	public record OutfitRequest(String title, List<OutfitItemRequest> items) {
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
			Instant createdAt) {

		public static OutfitResponse from(Outfit outfit, long likeCount, boolean likedByMe) {
			return new OutfitResponse(outfit.getId(), outfit.getTitle(), outfit.getStatus(), outfit.getOwner().getId(),
					outfit.getOwner().getUsername(), outfit.getItems().stream().map(OutfitItemResponse::from).toList(),
					likeCount, likedByMe, outfit.isHiddenByAdmin(), outfit.getCreatedAt());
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
