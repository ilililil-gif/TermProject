package fitting.catalog;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import fitting.outfit.OutfitItem.Category;

public interface CatalogItemRepository extends JpaRepository<CatalogItem, Long> {

	List<CatalogItem> findByCategoryOrderByIdAsc(Category category);
}
