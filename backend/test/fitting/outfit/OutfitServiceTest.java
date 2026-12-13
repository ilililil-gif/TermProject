package fitting.outfit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.transaction.BeforeTransaction;
import org.springframework.transaction.annotation.Transactional;

import fitting.support.DatabaseCleaner;
import fitting.user.User;
import fitting.user.UserRepository;
import fitting.common.ApiException.ForbiddenException;
import fitting.common.ApiException.InvalidStateException;
import fitting.common.ApiException.NotFoundException;
import fitting.common.ApiException.ValidationException;
import fitting.outfit.OutfitDtos.OutfitItemRequest;
import fitting.outfit.OutfitDtos.OutfitRequest;
import fitting.outfit.Outfit.OutfitStatus;
import fitting.outfit.OutfitItem.Category;
import fitting.outfit.OutfitService.FeedSort;
import fitting.user.User.Role;

@SpringBootTest
@Transactional
class OutfitServiceTest {

	@Autowired
	OutfitService service;
	@Autowired
	OutfitRepository outfits;
	@Autowired
	UserRepository users;
	@Autowired
	OutfitLikeRepository likes;
	@Autowired
	DatabaseCleaner cleaner;

	User owner;
	User other;
	User admin;

	/** Runs before the test's own transaction starts, so leftovers committed by other test classes are really gone. */
	@BeforeTransaction
	void emptyDatabase() {
		cleaner.clear();
	}

	@BeforeEach
	void createUsers() {
		owner = users.save(new User("owner", "hash", Role.USER));
		other = users.save(new User("other", "hash", Role.USER));
		admin = users.save(new User("admin", "hash", Role.ADMIN));
	}

	// ---------- helpers ----------

	static OutfitItemRequest item(Category category) {
		return new OutfitItemRequest(category, "상품 " + category, "https://img.example.com/a.png",
				"https://shop.example.com/p/1", 19900, 0.5, 0.5, 0.5);
	}

	static OutfitItemRequest itemAt(double x, double y, double scale) {
		return new OutfitItemRequest(Category.TOP, "상품", "https://img.example.com/a.png", null, null, x, y, scale);
	}

	static OutfitRequest request(String title, OutfitItemRequest... items) {
		return new OutfitRequest(title, List.of(items));
	}

	Outfit draft() {
		return service.create(owner, request("여름 코디", item(Category.TOP), item(Category.BOTTOM)));
	}

	Outfit published() {
		Outfit o = draft();
		return service.publish(owner, o.getId());
	}

	// ---------- create ----------

	@Test
	void create_asOwner_isDraft() {
		Outfit o = draft();

		assertThat(o.getStatus()).isEqualTo(OutfitStatus.DRAFT);
		assertThat(o.getOwner().getId()).isEqualTo(owner.getId());
		assertThat(o.getItems()).hasSize(2);
		assertThat(o.getCreatedAt()).isNotNull();
	}

	@Test
	void create_duplicateCategory_throwsValidation() {
		assertThatThrownBy(() -> service.create(owner, request("코디", item(Category.TOP), item(Category.TOP))))
				.isInstanceOf(ValidationException.class);
	}

	@Test
	void create_titleBlankOrOver50_throwsValidation() {
		assertThatThrownBy(() -> service.create(owner, request("  ", item(Category.TOP))))
				.isInstanceOf(ValidationException.class);
		assertThatThrownBy(() -> service.create(owner, request("가".repeat(21), item(Category.TOP))))
				.isInstanceOf(ValidationException.class);
		assertThat(service.create(owner, request("가".repeat(20), item(Category.TOP))).getId()).isNotNull();
	}

	@Test
	void create_coordinateOutOfRange_throwsValidation() {
		double[][] bad = {
				{1.5, 0.5, 0.5}, {-0.1, 0.5, 0.5}, {0.5, 1.01, 0.5}, {0.5, -0.5, 0.5},
				{0.5, 0.5, 0.0}, {0.5, 0.5, 2.5}, {Double.NaN, 0.5, 0.5}, {0.5, Double.NaN, 0.5},
				{0.5, 0.5, Double.NaN}, {Double.POSITIVE_INFINITY, 0.5, 0.5}, {0.5, 0.5, Double.POSITIVE_INFINITY}
		};
		for (double[] b : bad) {
			assertThatThrownBy(() -> service.create(owner, request("코디", itemAt(b[0], b[1], b[2]))))
					.as("x=%s y=%s scale=%s", b[0], b[1], b[2])
					.isInstanceOf(ValidationException.class);
		}
		assertThat(outfits.count()).isZero();
	}

	@Test
	void create_linkUrlNotHttps_throwsValidation() {
		for (String link : new String[] {"javascript:alert(1)", "http://shop.example.com", "data:text/html,x"}) {
			OutfitItemRequest bad = new OutfitItemRequest(Category.TOP, "상품", "https://img.example.com/a.png",
					link, null, 0.5, 0.5, 0.5);
			assertThatThrownBy(() -> service.create(owner, request("코디", bad)))
					.as(link).isInstanceOf(ValidationException.class);
		}
	}

	@Test
	void create_imageUrlNotAllowed_throwsValidation() {
		for (String image : new String[] {"javascript:alert(1)", "http://img.example.com/a.png", "//evil.example.com/a.png", "", null}) {
			OutfitItemRequest bad = new OutfitItemRequest(Category.TOP, "상품", image, null, null, 0.5, 0.5, 0.5);
			assertThatThrownBy(() -> service.create(owner, request("코디", bad)))
					.as(String.valueOf(image)).isInstanceOf(ValidationException.class);
		}
		// only the shopping hosts of the image proxy: others would see who looks at the outfit
		for (String image : new String[] {"https://tracker.test/pixel.png", "https://pstatic.net@tracker.test/a.png", "https://notpstatic.net/a.png"}) {
			OutfitItemRequest other = new OutfitItemRequest(Category.TOP, "상품", image, null, null, 0.5, 0.5, 0.5);
			assertThatThrownBy(() -> service.create(owner, request("코디", other))).as(image).isInstanceOf(ValidationException.class);
		}
		OutfitItemRequest shop = new OutfitItemRequest(Category.TOP, "상품", "https://shopping-phinf.pstatic.net/a.jpg", null, null, 0.5, 0.5, 0.5);
		assertThat(service.create(owner, request("코디", shop)).getItems()).hasSize(1);
		OutfitItemRequest demo = new OutfitItemRequest(Category.TOP, "데모", "/demo/top.png", null, null, 0.5, 0.5, 0.5);
		assertThat(service.create(owner, request("코디", demo)).getItems()).hasSize(1);
	}

	// ---------- update ----------

	@Test
	void update_byOwnerInDraft_ok() {
		Outfit o = draft();

		Outfit updated = service.update(owner, o.getId(), request("가을 코디", item(Category.SHOES)));

		assertThat(updated.getTitle()).isEqualTo("가을 코디");
		assertThat(updated.getItems()).hasSize(1);
		assertThat(updated.getItems().get(0).getCategory()).isEqualTo(Category.SHOES);
	}

	@Test
	void update_byOther_throwsForbidden() {
		Outfit o = draft();

		assertThatThrownBy(() -> service.update(other, o.getId(), request("해킹", item(Category.TOP))))
				.isInstanceOf(ForbiddenException.class);
		assertThat(outfits.findById(o.getId()).orElseThrow().getTitle()).isEqualTo("여름 코디");
	}

	@Test
	void update_whenPublished_throwsInvalidState() {
		Outfit o = published();
		assertThatThrownBy(() -> service.update(owner, o.getId(), request("수정", item(Category.TOP))))
				.isInstanceOf(InvalidStateException.class);
	}

	@Test
	void update_whenHidden_throwsInvalidState() {
		Outfit o = published();
		service.hide(owner, o.getId());
		assertThatThrownBy(() -> service.update(owner, o.getId(), request("수정", item(Category.TOP))))
				.isInstanceOf(InvalidStateException.class);
	}

	// ---------- publish ----------

	@Test
	void publish_ok() {
		assertThat(published().getStatus()).isEqualTo(OutfitStatus.PUBLISHED);
	}

	@Test
	void publish_withoutItems_throwsInvalidState() {
		Outfit o = service.create(owner, new OutfitRequest("빈 코디", List.of()));
		assertThatThrownBy(() -> service.publish(owner, o.getId())).isInstanceOf(InvalidStateException.class);
		assertThat(outfits.findById(o.getId()).orElseThrow().getStatus()).isEqualTo(OutfitStatus.DRAFT);
	}

	@Test
	void publish_byOther_throwsForbidden() {
		Outfit o = draft();
		assertThatThrownBy(() -> service.publish(other, o.getId())).isInstanceOf(ForbiddenException.class);
		assertThatThrownBy(() -> service.publish(admin, o.getId())).isInstanceOf(ForbiddenException.class);
	}

	@Test
	void publish_twice_throwsInvalidState() {
		Outfit o = published();
		assertThatThrownBy(() -> service.publish(owner, o.getId())).isInstanceOf(InvalidStateException.class);
	}

	// ---------- hide ----------

	@Test
	void hide_byOwner_ok() {
		Outfit o = published();
		assertThat(service.hide(owner, o.getId()).getStatus()).isEqualTo(OutfitStatus.HIDDEN);
	}

	@Test
	void hide_byAdmin_ok() {
		Outfit o = published();
		assertThat(service.hide(admin, o.getId()).getStatus()).isEqualTo(OutfitStatus.HIDDEN);
	}

	@Test
	void hide_byOther_throwsForbidden() {
		Outfit o = published();
		assertThatThrownBy(() -> service.hide(other, o.getId())).isInstanceOf(ForbiddenException.class);
		assertThat(outfits.findById(o.getId()).orElseThrow().getStatus()).isEqualTo(OutfitStatus.PUBLISHED);
	}

	@Test
	void hide_draft_throwsInvalidState() {
		Outfit o = draft();
		assertThatThrownBy(() -> service.hide(owner, o.getId())).isInstanceOf(InvalidStateException.class);
	}

	@Test
	void hide_alreadyHidden_throwsInvalidState() {
		Outfit o = published();
		service.hide(owner, o.getId());
		assertThatThrownBy(() -> service.hide(owner, o.getId())).isInstanceOf(InvalidStateException.class);
	}

	// ---------- unhide ----------

	@Test
	void unhide_afterOwnerHid_isPublishedAgain() {
		Outfit o = published();
		service.hide(owner, o.getId());
		assertThat(service.unhide(owner, o.getId()).getStatus()).isEqualTo(OutfitStatus.PUBLISHED);
	}

	@Test
	void unhide_afterAdminHid_throwsInvalidState_andStaysHidden() {
		Outfit o = published();
		service.hide(admin, o.getId());
		assertThatThrownBy(() -> service.unhide(owner, o.getId())).isInstanceOf(InvalidStateException.class);
		assertThat(outfits.findById(o.getId()).orElseThrow().getStatus()).isEqualTo(OutfitStatus.HIDDEN);
	}

	@Test
	void unhide_afterAdminHid_adminCanPublishAgain_butOtherUsersCannot() {
		Outfit o = published();
		service.hide(admin, o.getId());
		assertThatThrownBy(() -> service.unhide(other, o.getId())).isInstanceOf(ForbiddenException.class);
		assertThat(service.unhide(admin, o.getId()).getStatus()).isEqualTo(OutfitStatus.PUBLISHED);
		assertThat(outfits.findById(o.getId()).orElseThrow().isHiddenByAdmin()).isFalse();
	}

	@Test
	void unhide_byOtherOrAdmin_throwsForbidden() {
		Outfit o = published();
		service.hide(owner, o.getId());
		assertThatThrownBy(() -> service.unhide(other, o.getId())).isInstanceOf(ForbiddenException.class);
		assertThatThrownBy(() -> service.unhide(admin, o.getId())).isInstanceOf(ForbiddenException.class);
		assertThat(outfits.findById(o.getId()).orElseThrow().getStatus()).isEqualTo(OutfitStatus.HIDDEN);
	}

	@Test
	void unhide_notHidden_throwsInvalidState() {
		Outfit o = published();
		assertThatThrownBy(() -> service.unhide(owner, o.getId())).isInstanceOf(InvalidStateException.class);
	}

	@Test
	void unhide_afterSavingAsPrivate_isPublished() {
		Outfit o = draft();
		service.keepPrivate(owner, o.getId());
		assertThat(service.unhide(owner, o.getId()).getStatus()).isEqualTo(OutfitStatus.PUBLISHED);
	}

	// ---------- delete ----------

	@Test
	void delete_draft_ok() {
		Outfit o = draft();
		service.delete(owner, o.getId());
		assertThat(outfits.findById(o.getId())).isEmpty();
	}

	@Test
	void delete_published_throwsInvalidState() {
		Outfit o = published();
		assertThatThrownBy(() -> service.delete(owner, o.getId())).isInstanceOf(InvalidStateException.class);
		assertThat(outfits.findById(o.getId())).isPresent();
	}

	@Test
	void delete_hidden_removesOutfitAndItsLikes() {
		Outfit o = published();
		service.like(other, o.getId());
		service.hide(owner, o.getId());
		service.delete(owner, o.getId());
		outfits.flush(); // make the database check foreign keys now
		assertThat(outfits.findById(o.getId())).isEmpty();
		assertThat(likes.countByOutfitId(o.getId())).isZero();
	}

	@Test
	void delete_hiddenByAdmin_isAllowedForOwner() {
		Outfit o = published();
		service.hide(admin, o.getId());
		service.delete(owner, o.getId());
		assertThat(outfits.findById(o.getId())).isEmpty();
	}

	@Test
	void delete_byOther_throwsForbidden() {
		Outfit o = draft();
		assertThatThrownBy(() -> service.delete(other, o.getId())).isInstanceOf(ForbiddenException.class);
		assertThat(outfits.findById(o.getId())).isPresent();
	}

	@Test
	void unknownId_throwsNotFound() {
		assertThatThrownBy(() -> service.publish(owner, 999_999L)).isInstanceOf(NotFoundException.class);
		assertThatThrownBy(() -> service.getVisible(owner, 999_999L)).isInstanceOf(NotFoundException.class);
	}

	// ---------- read ----------

	@Test
	void getVisible_otherUserSeesOnlyPublished() {
		Outfit d = draft();
		Outfit p = published();
		Outfit h = published();
		service.hide(owner, h.getId());

		assertThatThrownBy(() -> service.getVisible(other, d.getId())).isInstanceOf(NotFoundException.class);
		assertThatThrownBy(() -> service.getVisible(other, h.getId())).isInstanceOf(NotFoundException.class);
		assertThat(service.getVisible(other, p.getId()).getId()).isEqualTo(p.getId());
	}

	@Test
	void getVisible_ownerAndAdminSeeAllStates() {
		Outfit d = draft();
		Outfit h = published();
		service.hide(owner, h.getId());

		for (User viewer : List.of(owner, admin)) {
			assertThat(service.getVisible(viewer, d.getId()).getId()).isEqualTo(d.getId());
			assertThat(service.getVisible(viewer, h.getId()).getId()).isEqualTo(h.getId());
		}
	}

	@Test
	void listPublic_returnsOnlyPublishedNewestFirst() {
		Outfit first = published();
		draft();
		Outfit hidden = published();
		service.hide(owner, hidden.getId());
		Outfit last = service.publish(other, service.create(other, request("새 코디", item(Category.SHOES))).getId());

		List<Outfit> result = service.listPublic(0, FeedSort.LATEST);

		assertThat(result).extracting(Outfit::getId).containsExactly(last.getId(), first.getId());
	}

	@Test
	void listPublic_mostLiked_ordersByLikesThenNewest() {
		Outfit old = published();
		Outfit liked = published();
		Outfit newest = published();
		service.like(other, liked.getId());
		draft(); // a draft never shows up, whatever its likes

		List<Outfit> result = service.listPublic(0, FeedSort.POPULAR);

		assertThat(result).extracting(Outfit::getId).containsExactly(liked.getId(), newest.getId(), old.getId());
	}

	@Test
	void listMine_returnsOnlyOwn() {
		Outfit mine = draft();
		service.create(other, request("남의 코디", item(Category.TOP)));

		assertThat(service.listMine(owner)).extracting(Outfit::getId).containsExactly(mine.getId());
	}

	@Test
	void listMine_limit_returnsOnlyTheNewestOnes() {
		Outfit first = draft();
		Outfit second = draft();
		Outfit third = draft();

		assertThat(service.listMine(owner, 2)).extracting(Outfit::getId).containsExactly(third.getId(), second.getId());
		assertThat(service.listMine(owner, 0)).extracting(Outfit::getId).containsExactly(third.getId());
		assertThat(service.listMine(owner, 1000)).extracting(Outfit::getId)
				.containsExactly(third.getId(), second.getId(), first.getId());
	}
}
