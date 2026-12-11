package fitting.outfit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.emptyString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import fitting.support.DatabaseCleaner;
import fitting.user.JwtService;
import fitting.user.User;
import fitting.user.UserRepository;
import com.jayway.jsonpath.JsonPath;
import fitting.outfit.Outfit.OutfitStatus;
import fitting.user.User.Role;

@SpringBootTest
@AutoConfigureMockMvc
class OutfitControllerTest {

	@Autowired
	MockMvc mvc;
	@Autowired
	UserRepository users;
	@Autowired
	OutfitRepository outfits;
	@Autowired
	JwtService jwt;
	@Autowired
	DatabaseCleaner cleaner;

	String ownerToken;
	String otherToken;
	String adminToken;

	@BeforeEach
	void setUp() {
		cleaner.clear();
		ownerToken = jwt.issue(users.save(new User("owner", "hash", Role.USER)));
		otherToken = jwt.issue(users.save(new User("other", "hash", Role.USER)));
		adminToken = jwt.issue(users.save(new User("admin", "hash", Role.ADMIN)));
	}

	// ---------- helpers ----------

	static String itemJson(String category, String x, String y, String scale) {
		return """
				{"category":"%s","title":"상품","imageUrl":"https://img.example.com/a.png",\
				"linkUrl":"https://shop.example.com/p/1","price":19900,"x":%s,"y":%s,"scale":%s}"""
				.formatted(category, x, y, scale);
	}

	static String outfitJson(String title, String... items) {
		return "{\"title\":\"%s\",\"items\":[%s]}".formatted(title, String.join(",", items));
	}

	static String validOutfit(String title) {
		return outfitJson(title, itemJson("TOP", "0.5", "0.3", "0.5"), itemJson("BOTTOM", "0.5", "0.6", "0.5"));
	}

	ResultActions send(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request,
			String token, String json) throws Exception {
		var builder = request;
		if (token != null) {
			builder = builder.header("Authorization", "Bearer " + token);
		}
		if (json != null) {
			builder = builder.contentType(MediaType.APPLICATION_JSON).content(json);
		}
		return mvc.perform(builder);
	}

	long createDraft(String token, String title) throws Exception {
		String body = send(post("/api/outfits"), token, validOutfit(title)).andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		return ((Number) JsonPath.read(body, "$.id")).longValue();
	}

	long createPublished(String token, String title) throws Exception {
		long id = createDraft(token, title);
		send(post("/api/outfits/" + id + "/publish"), token, null).andExpect(status().isOk());
		return id;
	}

	// ---------- tests ----------

	@Test
	void createThenReload_persistsDraft() throws Exception {
		send(post("/api/outfits"), ownerToken, validOutfit("여름 코디"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.status").value("DRAFT"))
				.andExpect(jsonPath("$.ownerName").value("owner"));
		long id = outfits.findAll().get(0).getId();

		send(get("/api/outfits/" + id), ownerToken, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("여름 코디"))
				.andExpect(jsonPath("$.status").value("DRAFT"))
				.andExpect(jsonPath("$.items", hasSize(2)))
				.andExpect(jsonPath("$.items[0].category").value("TOP"))
				.andExpect(jsonPath("$.items[0].x").value(0.5))
				.andExpect(jsonPath("$.likeCount").value(0))
				.andExpect(jsonPath("$.likedByMe").value(false));
	}

	@Test
	void unauthenticated_returns401() throws Exception {
		send(post("/api/outfits"), null, validOutfit("코디"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
		assertThat(outfits.count()).isZero();
	}

	@Test
	void otherUserUpdate_returns403_andDataUnchanged() throws Exception {
		long id = createDraft(ownerToken, "원래 제목");

		send(put("/api/outfits/" + id), otherToken, validOutfit("해킹한 제목"))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("FORBIDDEN"));

		assertThat(outfits.findById(id).orElseThrow().getTitle()).isEqualTo("원래 제목");
	}

	@Test
	void ownerUpdateDraft_returns200() throws Exception {
		long id = createDraft(ownerToken, "원래 제목");

		send(put("/api/outfits/" + id), ownerToken, outfitJson("바뀐 제목", itemJson("SHOES", "0.5", "0.9", "0.3")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("바뀐 제목"))
				.andExpect(jsonPath("$.items", hasSize(1)));
	}

	@Test
	void updatePublished_returns409_withMessage() throws Exception {
		long id = createPublished(ownerToken, "공개 코디");

		send(put("/api/outfits/" + id), ownerToken, validOutfit("수정 시도"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("INVALID_STATE"))
				.andExpect(jsonPath("$.message").value(not(emptyString())));
		assertThat(outfits.findById(id).orElseThrow().getTitle()).isEqualTo("공개 코디");
	}

	@Test
	void invalidBody_returns400_andNothingSaved() throws Exception {
		// coordinates outside the mannequin
		send(post("/api/outfits"), ownerToken, outfitJson("코디", itemJson("TOP", "1.5", "0.3", "0.5")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("VALIDATION"))
				.andExpect(jsonPath("$.message").value(not(emptyString())));
		// not JSON at all
		send(post("/api/outfits"), ownerToken, "{not json").andExpect(status().isBadRequest());
		// a number the JSON spec does not allow
		send(post("/api/outfits"), ownerToken, outfitJson("코디", itemJson("TOP", "NaN", "0.3", "0.5")))
				.andExpect(status().isBadRequest());
		// unknown category
		send(post("/api/outfits"), ownerToken, outfitJson("코디", itemJson("HAT", "0.5", "0.3", "0.5")))
				.andExpect(status().isBadRequest());

		assertThat(outfits.count()).isZero();
	}

	@Test
	void getOthersDraft_returns404() throws Exception {
		long id = createDraft(ownerToken, "비밀 코디");

		send(get("/api/outfits/" + id), otherToken, null).andExpect(status().isNotFound());
		send(get("/api/outfits/" + id), adminToken, null).andExpect(status().isOk());
	}

	@Test
	void adminCanHideOthersPublished() throws Exception {
		long id = createPublished(ownerToken, "공개 코디");

		send(post("/api/outfits/" + id + "/hide"), adminToken, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("HIDDEN"));
	}

	@Test
	void hiddenList_isForAdminsOnly_andHoldsOnlyWhatAnAdminHid() throws Exception {
		long byAdmin = createPublished(ownerToken, "관리자가 숨긴 코디");
		long byOwner = createPublished(ownerToken, "내가 숨긴 코디");
		createPublished(ownerToken, "그대로 공개");
		send(post("/api/outfits/" + byAdmin + "/hide"), adminToken, null).andExpect(status().isOk());
		send(post("/api/outfits/" + byOwner + "/hide"), ownerToken, null).andExpect(status().isOk());

		send(get("/api/outfits/hidden"), adminToken, null).andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].title").value("관리자가 숨긴 코디"));
		send(get("/api/outfits/hidden"), ownerToken, null).andExpect(status().isForbidden());
		mvc.perform(get("/api/outfits/hidden")).andExpect(status().isUnauthorized());
	}

	@Test
	void ownerCanUnhideOwnHide_butNotAdminHide() throws Exception {
		long mine = createPublished(ownerToken, "내가 숨긴 코디");
		send(post("/api/outfits/" + mine + "/hide"), ownerToken, null)
				.andExpect(jsonPath("$.hiddenByAdmin").value(false));
		send(post("/api/outfits/" + mine + "/unhide"), ownerToken, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("PUBLISHED"));

		long moderated = createPublished(ownerToken, "관리자가 숨긴 코디");
		send(post("/api/outfits/" + moderated + "/hide"), adminToken, null)
				.andExpect(jsonPath("$.hiddenByAdmin").value(true));
		send(post("/api/outfits/" + moderated + "/unhide"), ownerToken, null).andExpect(status().isConflict());
		assertThat(outfits.findById(moderated).orElseThrow().getStatus()).isEqualTo(OutfitStatus.HIDDEN);

		// the admin who hid it can make it public again
		send(post("/api/outfits/" + moderated + "/unhide"), adminToken, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("PUBLISHED"))
				.andExpect(jsonPath("$.hiddenByAdmin").value(false));
	}

	@Test
	void otherUserCannotHide_returns403() throws Exception {
		long id = createPublished(ownerToken, "공개 코디");

		send(post("/api/outfits/" + id + "/hide"), otherToken, null).andExpect(status().isForbidden());
		assertThat(outfits.findById(id).orElseThrow().getStatus()).isEqualTo(OutfitStatus.PUBLISHED);
	}

	@Test
	void deletePublished_returns409_andDeleteDraftReturns204() throws Exception {
		long published = createPublished(ownerToken, "공개 코디");
		long draft = createDraft(ownerToken, "작성중 코디");

		send(delete("/api/outfits/" + published), ownerToken, null).andExpect(status().isConflict());
		assertThat(outfits.findById(published)).isPresent();

		send(delete("/api/outfits/" + draft), ownerToken, null).andExpect(status().isNoContent());
		send(get("/api/outfits/" + draft), ownerToken, null).andExpect(status().isNotFound());
	}

	@Test
	void lists_mineAndPublic() throws Exception {
		createPublished(ownerToken, "공개 코디");
		createDraft(ownerToken, "작성중 코디");
		createDraft(otherToken, "남의 코디");

		send(get("/api/outfits/mine"), ownerToken, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(2)));
		send(get("/api/outfits/public"), otherToken, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].title").value("공개 코디"));
	}

	@Test
	void anonymousVisitor_canBrowsePublishedOnly() throws Exception {
		long published = createPublished(ownerToken, "공개 코디");
		long draft = createDraft(ownerToken, "작성중 코디");
		long hidden = createPublished(ownerToken, "숨길 코디");
		send(post("/api/outfits/" + hidden + "/hide"), ownerToken, null).andExpect(status().isOk());

		send(get("/api/outfits/public"), null, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].likedByMe").value(false));
		send(get("/api/outfits/" + published), null, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("공개 코디"));
		// drafts and hidden outfits look like they do not exist, not like "log in first"
		send(get("/api/outfits/" + draft), null, null).andExpect(status().isNotFound());
		send(get("/api/outfits/" + hidden), null, null).andExpect(status().isNotFound());
	}

	@Test
	void anonymousVisitor_cannotUseMineOrWrite() throws Exception {
		long published = createPublished(ownerToken, "공개 코디");

		send(get("/api/outfits/mine"), null, null).andExpect(status().isUnauthorized());
		send(post("/api/outfits/" + published + "/like"), null, null).andExpect(status().isUnauthorized());
		send(post("/api/outfits/" + published + "/copy"), null, null).andExpect(status().isUnauthorized());
		send(post("/api/outfits/" + published + "/hide"), null, null).andExpect(status().isUnauthorized());
	}

	@Test
	void publicFeed_sortPopular_putsMostLikedFirst_andRejectsUnknownSort() throws Exception {
		createPublished(ownerToken, "조용한 코디");
		long liked = createPublished(ownerToken, "인기 코디");
		createPublished(ownerToken, "최신 코디");
		send(post("/api/outfits/" + liked + "/like"), otherToken, null).andExpect(status().isCreated());

		send(get("/api/outfits/public?sort=popular"), null, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].title").value("인기 코디"))
				.andExpect(jsonPath("$[1].title").value("최신 코디"));
		send(get("/api/outfits/public?sort=latest"), null, null)
				.andExpect(jsonPath("$[0].title").value("최신 코디"));
		send(get("/api/outfits/public?sort=random"), null, null)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("VALIDATION"));
	}

	@Test
	void liked_listsMyLikes_newestLikeFirst_withoutHiddenOnes() throws Exception {
		long first = createPublished(ownerToken, "먼저 누른 코디");
		long second = createPublished(ownerToken, "나중에 누른 코디");
		long hidden = createPublished(ownerToken, "숨겨질 코디");
		createPublished(ownerToken, "안 누른 코디");
		send(post("/api/outfits/" + first + "/like"), otherToken, null).andExpect(status().isCreated());
		send(post("/api/outfits/" + hidden + "/like"), otherToken, null).andExpect(status().isCreated());
		send(post("/api/outfits/" + second + "/like"), otherToken, null).andExpect(status().isCreated());
		send(post("/api/outfits/" + hidden + "/hide"), ownerToken, null).andExpect(status().isOk());

		send(get("/api/outfits/liked"), otherToken, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(2)))
				.andExpect(jsonPath("$[0].title").value("나중에 누른 코디"))
				.andExpect(jsonPath("$[1].title").value("먼저 누른 코디"))
				.andExpect(jsonPath("$[0].likedByMe").value(true));
		// someone else's likes are not mine
		send(get("/api/outfits/liked"), adminToken, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(0)));
		send(get("/api/outfits/liked"), null, null).andExpect(status().isUnauthorized());
	}

	@Test
	void lists_giveEachOutfitItsOwnLikeCount_andLikedByMe() throws Exception {
		long a = createPublished(ownerToken, "코디 A");
		long b = createPublished(ownerToken, "코디 B");
		createPublished(ownerToken, "코디 C");
		send(post("/api/outfits/" + a + "/like"), otherToken, null).andExpect(status().isCreated());
		send(post("/api/outfits/" + b + "/like"), otherToken, null).andExpect(status().isCreated());
		send(post("/api/outfits/" + a + "/like"), adminToken, null).andExpect(status().isCreated());

		// newest first: C, B, A
		send(get("/api/outfits/public"), otherToken, null).andExpect(status().isOk())
				.andExpect(jsonPath("$[0].likeCount").value(0)).andExpect(jsonPath("$[0].likedByMe").value(false))
				.andExpect(jsonPath("$[1].likeCount").value(1)).andExpect(jsonPath("$[1].likedByMe").value(true))
				.andExpect(jsonPath("$[2].likeCount").value(2)).andExpect(jsonPath("$[2].likedByMe").value(true));
		send(get("/api/outfits/public"), null, null)
				.andExpect(jsonPath("$[2].likeCount").value(2)).andExpect(jsonPath("$[2].likedByMe").value(false));
		send(get("/api/outfits/mine"), ownerToken, null)
				.andExpect(jsonPath("$[0].likeCount").value(0)).andExpect(jsonPath("$[2].likeCount").value(2));
	}

	@Test
	void publicFeed_searchWordLongerThanTheSearchBox_returns400() throws Exception {
		send(get("/api/outfits/public?q=" + "가".repeat(101)), null, null).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("VALIDATION"));
		send(get("/api/outfits/public?q=" + "가".repeat(100)), null, null).andExpect(status().isOk());
	}

	@Test
	void garbageToken_onPublicEndpoint_returns401() throws Exception {
		send(get("/api/outfits/public"), "not-a-token", null).andExpect(status().isUnauthorized());
	}

	@Test
	void like_twice_returns409_andCountStays1() throws Exception {
		long id = createPublished(ownerToken, "공개 코디");

		send(post("/api/outfits/" + id + "/like"), otherToken, null)
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.likeCount").value(1))
				.andExpect(jsonPath("$.likedByMe").value(true));
		send(post("/api/outfits/" + id + "/like"), otherToken, null)
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("DUPLICATE"));

		send(get("/api/outfits/" + id), otherToken, null)
				.andExpect(jsonPath("$.likeCount").value(1))
				.andExpect(jsonPath("$.likedByMe").value(true));
		send(get("/api/outfits/" + id), ownerToken, null)
				.andExpect(jsonPath("$.likeCount").value(1))
				.andExpect(jsonPath("$.likedByMe").value(false));
	}

	@Test
	void like_ownOutfit_returns403() throws Exception {
		long id = createPublished(ownerToken, "공개 코디");

		send(post("/api/outfits/" + id + "/like"), ownerToken, null).andExpect(status().isForbidden());
	}

	@Test
	void copy_returns201_asDraftOwnedByCaller() throws Exception {
		long id = createPublished(ownerToken, "공개 코디");

		send(post("/api/outfits/" + id + "/copy"), otherToken, null)
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.status").value("DRAFT"))
				.andExpect(jsonPath("$.ownerName").value("other"))
				.andExpect(jsonPath("$.title").value("(복사) 공개 코디"))
				.andExpect(jsonPath("$.items", hasSize(2)));
		assertThat(outfits.count()).isEqualTo(2);
	}

	@Test
	void publishingACopy_returns409() throws Exception {
		long id = createPublished(ownerToken, "공개 코디");
		send(post("/api/outfits/" + id + "/copy"), otherToken, null).andExpect(jsonPath("$.copied").value(true));
		long copyId = outfits.findAll().stream().mapToLong(o -> o.getId()).max().orElseThrow();

		send(post("/api/outfits/" + copyId + "/publish"), otherToken, null).andExpect(status().isConflict())
				.andExpect(jsonPath("$.message").value("가져온 코디는 공개할 수 없습니다."));
		send(get("/api/outfits/" + id), null, null).andExpect(jsonPath("$.copied").value(false));
	}

	@Test
	void keepPrivate_finishesADraft_thatCanBePublishedLater() throws Exception {
		long id = createDraft(ownerToken, "비공개로 둘 코디");

		send(post("/api/outfits/" + id + "/keep-private"), otherToken, null).andExpect(status().isForbidden());
		send(post("/api/outfits/" + id + "/keep-private"), ownerToken, null).andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("HIDDEN")).andExpect(jsonPath("$.hiddenByAdmin").value(false));
		send(get("/api/outfits/" + id), otherToken, null).andExpect(status().isNotFound());
		// finished once: not a temporary save any more
		send(post("/api/outfits/" + id + "/keep-private"), ownerToken, null).andExpect(status().isConflict());

		send(post("/api/outfits/" + id + "/unhide"), ownerToken, null).andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("PUBLISHED"));
	}

	@Test
	void keepPrivate_ofACopy_returns409() throws Exception {
		long id = createPublished(ownerToken, "공개 코디");
		send(post("/api/outfits/" + id + "/copy"), otherToken, null).andExpect(status().isCreated());
		long copyId = outfits.findAll().stream().mapToLong(o -> o.getId()).max().orElseThrow();

		send(post("/api/outfits/" + copyId + "/keep-private"), otherToken, null).andExpect(status().isConflict());

		assertThat(outfits.findById(copyId).orElseThrow().getStatus()).isEqualTo(OutfitStatus.DRAFT);
	}

	@Test
	void copy_ofOthersDraft_returns404() throws Exception {
		long id = createDraft(ownerToken, "작성중");

		send(post("/api/outfits/" + id + "/copy"), otherToken, null).andExpect(status().isNotFound());
	}
}
