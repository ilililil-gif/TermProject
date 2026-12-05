package com.fitting.outfit;

public record OutfitItemResponse(Long id, Category category, String title, String imageUrl, String linkUrl,
		Integer price, double x, double y, double scale) {

	public static OutfitItemResponse from(OutfitItem item) {
		return new OutfitItemResponse(item.getId(), item.getCategory(), item.getTitle(), item.getImageUrl(),
				item.getLinkUrl(), item.getPrice(), item.getX(), item.getY(), item.getScale());
	}
}
