package com.fitting.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.fitting.common.ValidationException;
import com.fitting.outfit.Category;

class CatalogServiceTest {

	NaverShopClient naver;
	CatalogItemRepository demoItems;
	CatalogService service;

	static NaverShopClient.NaverItem naverItem(String title, String link, String image, String lprice, String id) {
		return new NaverShopClient.NaverItem(title, link, image, lprice, id);
	}

	@BeforeEach
	void setUp() {
		naver = mock(NaverShopClient.class);
		demoItems = mock(CatalogItemRepository.class);
		when(demoItems.findByCategoryOrderByIdAsc(Category.TOP)).thenReturn(List.of(
				new CatalogItem(Category.TOP, "데모 티셔츠", "/demo/top-1.png", null, 15000),
				new CatalogItem(Category.TOP, "데모 셔츠", "/demo/top-2.png", null, 25000)));
		service = new CatalogService(naver, new NaverProperties("id", "secret", null), demoItems);
	}

	@Test
	void search_usesNaverResults_stripsHtmlTags() {
		when(naver.search(anyString(), anyInt())).thenReturn(List.of(naverItem("<b>린넨</b> 셔츠 <b>화이트</b>",
				"https://shop.example.com/p/1", "https://shopping-phinf.pstatic.net/a.jpg", "29900", "111")));

		List<CatalogItemDto> result = service.search(Category.TOP, "린넨");

		assertThat(result).hasSize(1);
		CatalogItemDto dto = result.get(0);
		assertThat(dto.title()).isEqualTo("린넨 셔츠 화이트");
		assertThat(dto.id()).isEqualTo("naver:111");
		assertThat(dto.category()).isEqualTo(Category.TOP);
		assertThat(dto.imageUrl()).isEqualTo("https://shopping-phinf.pstatic.net/a.jpg");
		assertThat(dto.linkUrl()).isEqualTo("https://shop.example.com/p/1");
		assertThat(dto.price()).isEqualTo(29900);
		assertThat(dto.source()).isEqualTo("naver");
		assertThat(dto.preCut()).isFalse();
		// the user's words plus the category word go to Naver
		verify(naver).search(contains("린넨"), anyInt());
		verify(naver).search(contains("상의"), anyInt());
	}

	@Test
	void search_httpImageIsUpgradedToHttps_andUnsafeLinkIsDropped() {
		when(naver.search(anyString(), anyInt())).thenReturn(List.of(naverItem("셔츠", "javascript:alert(1)",
				"http://shopping-phinf.pstatic.net/a.jpg", "", "1")));

		CatalogItemDto dto = service.search(Category.TOP, "셔츠").get(0);

		assertThat(dto.imageUrl()).isEqualTo("https://shopping-phinf.pstatic.net/a.jpg");
		assertThat(dto.linkUrl()).isNull();
		assertThat(dto.price()).isNull();
	}

	@Test
	void search_itemWithoutUsableImage_isSkipped() {
		when(naver.search(anyString(), anyInt())).thenReturn(List.of(
				naverItem("이미지 없음", "https://s.example.com", "", "1000", "1"),
				naverItem("이상한 이미지", "https://s.example.com", "javascript:x", "1000", "2"),
				naverItem("정상", "https://s.example.com", "https://shopping-phinf.pstatic.net/ok.jpg", "1000", "3")));

		assertThat(service.search(Category.TOP, "셔츠")).extracting(CatalogItemDto::title).containsExactly("정상");
	}

	@Test
	void search_naverThrows_fallsBackToDemoItems() {
		when(naver.search(anyString(), anyInt())).thenThrow(new RuntimeException("naver is down"));

		List<CatalogItemDto> result = service.search(Category.TOP, "셔츠");

		assertThat(result).extracting(CatalogItemDto::title).containsExactly("데모 티셔츠", "데모 셔츠");
		assertThat(result).allSatisfy(dto -> {
			assertThat(dto.source()).isEqualTo("demo");
			assertThat(dto.preCut()).isTrue();
			assertThat(dto.imageUrl()).startsWith("/demo/");
		});
	}

	@Test
	void search_noKeysConfigured_usesDemoItems() {
		CatalogService unconfigured = new CatalogService(naver, new NaverProperties("", "", null), demoItems);

		assertThat(unconfigured.search(Category.TOP, "셔츠")).hasSize(2);
		verify(naver, never()).search(anyString(), anyInt());
	}

	@Test
	void search_naverEmptyResult_returnsEmptyList_notDemo() {
		when(naver.search(anyString(), anyInt())).thenReturn(List.of());

		assertThat(service.search(Category.TOP, "아무도모르는상품")).isEmpty();
	}

	@Test
	void search_blankQuery_returnsDemoItemsOfCategory() {
		assertThat(service.search(Category.TOP, "  ")).hasSize(2);
		assertThat(service.search(Category.TOP, null)).hasSize(2);
		verify(naver, never()).search(anyString(), anyInt());
	}

	@Test
	void search_queryOver50Chars_throwsValidation() {
		assertThatThrownBy(() -> service.search(Category.TOP, "가".repeat(51))).isInstanceOf(ValidationException.class);
		assertThat(service.search(Category.TOP, "가".repeat(50))).isNotNull();
	}
}
