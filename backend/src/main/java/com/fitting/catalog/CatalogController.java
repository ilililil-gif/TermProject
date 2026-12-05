package com.fitting.catalog;

import java.time.Duration;
import java.util.List;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.fitting.common.CurrentUser;
import com.fitting.outfit.Category;

@RestController
@RequestMapping("/api/catalog")
public class CatalogController {

	private final CatalogService catalog;
	private final ImageProxyService images;
	private final CurrentUser currentUser;

	public CatalogController(CatalogService catalog, ImageProxyService images, CurrentUser currentUser) {
		this.catalog = catalog;
		this.images = images;
		this.currentUser = currentUser;
	}

	@GetMapping("/search")
	public List<CatalogItemDto> search(@RequestParam Category category,
			@RequestParam(required = false, defaultValue = "") String query) {
		currentUser.require();
		return catalog.search(category, query);
	}

	@GetMapping("/image")
	public ResponseEntity<byte[]> image(@RequestParam String url) {
		currentUser.require();
		ProxiedImage image = images.fetch(url);
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(image.contentType()))
				.cacheControl(CacheControl.maxAge(Duration.ofDays(1)).cachePrivate())
				.body(image.bytes());
	}
}
