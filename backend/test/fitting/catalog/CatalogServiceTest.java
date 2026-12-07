package fitting.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import fitting.outfit.OutfitItem.Category;

class CatalogServiceTest {

	CatalogItemRepository demoItems;
	CatalogService service;

	@BeforeEach
	void setUp() {
		demoItems = mock(CatalogItemRepository.class);
		when(demoItems.findByCategoryOrderByIdAsc(Category.TOP)).thenReturn(List.of(
				new CatalogItem(Category.TOP, "데모 티셔츠", "/demo/top-1.png", null, 15000),
				new CatalogItem(Category.TOP, "데모 셔츠", "/demo/top-2.png", null, 25000)));
		service = new CatalogService(demoItems);
	}

	@Test
	void items_returnsDemoItemsOfCategory() {
		List<CatalogItemDto> result = service.items(Category.TOP);

		assertThat(result).extracting(CatalogItemDto::title).containsExactly("데모 티셔츠", "데모 셔츠");
		assertThat(result).allSatisfy(dto -> {
			assertThat(dto.source()).isEqualTo("demo");
			assertThat(dto.imageUrl()).startsWith("/demo/");
		});
	}

}
