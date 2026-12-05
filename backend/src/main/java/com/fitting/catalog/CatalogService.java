package com.fitting.catalog;

import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.fitting.common.ValidationException;
import com.fitting.outfit.Category;

/**
 * Product search. Naver is the normal source; the bundled demo items are used when Naver is not configured,
 * is unreachable, or when there is no search word. An empty answer from Naver is a real answer ("nothing
 * matches"), not a failure, so it is not replaced by demo items.
 */
@org.springframework.stereotype.Service
public class CatalogService {

	private static final Logger log = LoggerFactory.getLogger(CatalogService.class);
	static final int MAX_QUERY = 50;
	static final int RESULTS = 20;
	private static final Map<Category, String> CATEGORY_WORD = Map.of(
			Category.TOP, "상의", Category.BOTTOM, "하의", Category.SHOES, "신발");

	private final NaverShopClient naver;
	private final NaverProperties naverProperties;
	private final CatalogItemRepository demoItems;

	public CatalogService(NaverShopClient naver, NaverProperties naverProperties, CatalogItemRepository demoItems) {
		this.naver = naver;
		this.naverProperties = naverProperties;
		this.demoItems = demoItems;
	}

	public List<CatalogItemDto> search(Category category, String query) {
		String q = query == null ? "" : query.strip();
		if (q.length() > MAX_QUERY) {
			throw new ValidationException("검색어는 " + MAX_QUERY + "자 이하여야 합니다.");
		}
		if (q.isEmpty() || !naverProperties.isConfigured()) {
			return demo(category);
		}
		try {
			return naver.search(q + " " + CATEGORY_WORD.get(category), RESULTS).stream()
					.map(item -> toDto(category, item))
					.filter(dto -> dto != null)
					.toList();
		} catch (RuntimeException e) {
			log.warn("Naver search failed, serving demo items instead: {}", e.toString());
			return demo(category);
		}
	}

	private List<CatalogItemDto> demo(Category category) {
		return demoItems.findByCategoryOrderByIdAsc(category).stream()
				.map(item -> new CatalogItemDto("demo:" + item.getId(), item.getCategory(), item.getTitle(),
						item.getImageUrl(), item.getLinkUrl(), item.getPrice(), true, "demo"))
				.toList();
	}

	/** Returns null for results we cannot use (no picture we may show). */
	private static CatalogItemDto toDto(Category category, NaverShopClient.NaverItem item) {
		String image = httpsImage(item.image());
		if (image == null) {
			return null;
		}
		String link = item.link() != null && item.link().startsWith("https://") ? item.link() : null;
		return new CatalogItemDto("naver:" + item.productId(), category, cleanTitle(item.title()), image, link,
				parsePrice(item.lprice()), false, "naver");
	}

	private static String httpsImage(String image) {
		if (image == null || image.isBlank()) {
			return null;
		}
		if (image.startsWith("http://")) {
			return "https://" + image.substring("http://".length());
		}
		return image.startsWith("https://") ? image : null;
	}

	/** Naver wraps matched words in tags and escapes a few characters; show plain text. */
	static String cleanTitle(String title) {
		if (title == null) {
			return "";
		}
		return title.replaceAll("<[^>]*>", "")
				.replace("&quot;", "\"").replace("&#39;", "'").replace("&lt;", "<").replace("&gt;", ">")
				.replace("&amp;", "&")
				.strip();
	}

	private static Integer parsePrice(String price) {
		try {
			int value = Integer.parseInt(price == null ? "" : price.strip());
			return value >= 0 ? value : null;
		} catch (NumberFormatException e) {
			return null;
		}
	}
}
