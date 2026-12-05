package com.fitting.outfit;

/** x and y are the item's center relative to the mannequin canvas (0..1); scale is its size factor (0.05..2). */
public record OutfitItemRequest(Category category, String title, String imageUrl, String linkUrl, Integer price,
		double x, double y, double scale) {
}
