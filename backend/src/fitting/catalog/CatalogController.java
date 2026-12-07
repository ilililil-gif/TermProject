package fitting.catalog;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import fitting.common.CurrentUser;
import fitting.outfit.OutfitItem.Category;

@RestController
@RequestMapping("/api/catalog")
public class CatalogController {

	private final CatalogService catalog;
	private final CurrentUser currentUser;

	public CatalogController(CatalogService catalog, CurrentUser currentUser) {
		this.catalog = catalog;
		this.currentUser = currentUser;
	}

	@GetMapping("/items")
	public List<CatalogItemDto> items(@RequestParam Category category) {
		currentUser.require();
		return catalog.items(category);
	}

}
