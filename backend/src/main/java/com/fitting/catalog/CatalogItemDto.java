package com.fitting.catalog;

import com.fitting.outfit.Category;

/**
 * One search result. source is "naver" or "demo". preCut means the picture is already transparent
 * (bundled demo pictures), so the browser must not run background removal on it.
 */
public record CatalogItemDto(String id, Category category, String title, String imageUrl, String linkUrl,
		Integer price, boolean preCut, String source) {
}
