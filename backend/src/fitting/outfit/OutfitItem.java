package fitting.outfit;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** A snapshot of a product in an outfit: what it is, where the picture lives and where to buy it. */
@Entity
@Table(name = "outfit_items")
public class OutfitItem {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "outfit_id")
	private Outfit outfit;

	// A plain string column, so a new kind needs no change of the table.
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

	private double x;
	private double y;
	private double scale;

	protected OutfitItem() {
	}

	public OutfitItem(Category category, String title, String imageUrl, String linkUrl, Integer price,
			double x, double y, double scale) {
		this.category = category;
		this.title = title;
		this.imageUrl = imageUrl;
		this.linkUrl = linkUrl;
		this.price = price;
		this.x = x;
		this.y = y;
		this.scale = scale;
	}

	void attachTo(Outfit outfit) {
		this.outfit = outfit;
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

	public double getX() {
		return x;
	}

	public double getY() {
		return y;
	}

	public double getScale() {
		return scale;
	}

	public enum Category {
		TOP, BOTTOM, SHOES,
		/** Everything else: belt, hat, tie, jewellery, watch, bag, ... An outfit may hold several. */
		ACCESSORY
	}
}
