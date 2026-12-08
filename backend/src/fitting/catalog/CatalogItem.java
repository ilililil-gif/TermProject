package fitting.catalog;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import fitting.outfit.OutfitItem.Category;

/** A bundled demo product with an already-cut-out picture: listed in the editor's product panel. */
@Entity
@Table(name = "catalog_items")
public class CatalogItem {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(nullable = false, length = 12)
	private Category category;

	@Column(nullable = false, length = 200)
	private String title;

	@Column(nullable = false, length = 1000)
	private String imageUrl;

	@Column(length = 1000)
	private String linkUrl;

	private Integer price;

	protected CatalogItem() {
	}

	public CatalogItem(Category category, String title, String imageUrl, String linkUrl, Integer price) {
		this.category = category;
		this.title = title;
		this.imageUrl = imageUrl;
		this.linkUrl = linkUrl;
		this.price = price;
	}

	public Long getId() {
		return id;
	}

	public Category getCategory() {
		return category;
	}

	public String getTitle() {
		return title;
	}

	public String getImageUrl() {
		return imageUrl;
	}

	public String getLinkUrl() {
		return linkUrl;
	}

	public Integer getPrice() {
		return price;
	}
}
