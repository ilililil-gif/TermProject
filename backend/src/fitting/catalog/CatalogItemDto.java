package fitting.catalog;

import fitting.outfit.OutfitItem.Category;

/**
 * One product of the catalog. source is "demo" (bundled example item); the browser marks what the user adds itself as "custom".
 */
public record CatalogItemDto(String id, Category category, String title, String imageUrl, String linkUrl,
		Integer price, String source) {
}
