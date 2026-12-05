package com.fitting.catalog;

import com.fitting.outfit.Category;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A bundled demo product with an already-cut-out picture: the safety net when Naver is unavailable. */
@Entity
@Table(name = "catalog_items")
public class CatalogItem {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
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
