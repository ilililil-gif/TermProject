package fitting.catalog;

import java.util.List;

import org.springframework.stereotype.Service;

import fitting.outfit.OutfitItem.Category;

/**
 * The product list of a category: the bundled example items (one Musinsa product per category, pictures under /demo/). Other
 * clothes are added in the browser from a picture address, so there is no outside shop search.
 */
@Service
public class CatalogService {

	private final CatalogItemRepository demoItems;

	public CatalogService(CatalogItemRepository demoItems) {
		this.demoItems = demoItems;
	}

	public List<CatalogItemDto> items(Category category) {
		return demoItems.findByCategoryOrderByIdAsc(category).stream()
				.map(item -> new CatalogItemDto("demo:" + item.getId(), item.getCategory(), item.getTitle(),
						item.getImageUrl(), item.getLinkUrl(), item.getPrice(), "demo"))
				.toList();
	}
}
