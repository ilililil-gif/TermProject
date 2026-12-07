package fitting.outfit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.doThrow;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import fitting.support.DatabaseCleaner;
import fitting.user.User;
import fitting.user.UserRepository;
import fitting.common.ApiException.DuplicateException;
import fitting.common.ApiException.ForbiddenException;
import fitting.common.ApiException.InvalidStateException;
import fitting.common.ApiException.NotFoundException;
import fitting.outfit.OutfitDtos.OutfitItemRequest;
import fitting.outfit.OutfitDtos.OutfitRequest;
import fitting.outfit.Outfit.OutfitStatus;
import fitting.outfit.OutfitItem.Category;
import fitting.user.User.Role;

/** Not @Transactional on purpose: the rollback test needs real commits and real rollbacks. */
@SpringBootTest
class LikeAndCopyTest {

	@Autowired
	OutfitService service;
	@Autowired
	OutfitRepository outfits;
	@Autowired
	OutfitLikeRepository likes;
	@Autowired
	UserRepository users;
	@Autowired
	DatabaseCleaner cleaner;
	@MockitoSpyBean
	OutfitItemRepository itemRepository;

	User owner;
	User other;
	User admin;

	@BeforeEach
	void setUp() {
		cleaner.clear();
		owner = users.save(new User("owner", "hash", Role.USER));
		other = users.save(new User("other", "hash", Role.USER));
		admin = users.save(new User("admin", "hash", Role.ADMIN));
	}

	Outfit draft(String title) {
		return service.create(owner, new OutfitRequest(title, List.of(
				new OutfitItemRequest(Category.TOP, "티셔츠", "https://img.example.com/t.png",
						"https://shop.example.com/t", 19900, 0.5, 0.3, 0.6),
				new OutfitItemRequest(Category.BOTTOM, "청바지", "https://img.example.com/b.png",
						null, null, 0.5, 0.65, 0.5))));
	}

	Outfit published(String title) {
		return service.publish(owner, draft(title).getId());
	}

	// ---------- like ----------

	@Test
	void like_published_countBecomes1() {
		Outfit o = published("공개 코디");

		assertThat(service.like(other, o.getId())).isEqualTo(1);
		assertThat(service.likeCount(o.getId())).isEqualTo(1);
		assertThat(service.isLikedBy(o.getId(), other.getId())).isTrue();
		assertThat(service.isLikedBy(o.getId(), owner.getId())).isFalse();
	}

	@Test
	void like_twice_throwsDuplicate_countStays1() {
		Outfit o = published("공개 코디");
		service.like(other, o.getId());

		assertThatThrownBy(() -> service.like(other, o.getId())).isInstanceOf(DuplicateException.class);
		assertThat(service.likeCount(o.getId())).isEqualTo(1);
	}

	@Test
	void like_ownOutfit_throwsForbidden() {
		Outfit o = published("공개 코디");
		assertThatThrownBy(() -> service.like(owner, o.getId())).isInstanceOf(ForbiddenException.class);
		assertThat(service.likeCount(o.getId())).isZero();
	}

	@Test
	void like_nonPublishedByOther_throwsNotFound() {
		Outfit d = draft("작성중");
		Outfit h = published("숨길 코디");
		service.hide(owner, h.getId());

		assertThatThrownBy(() -> service.like(other, d.getId())).isInstanceOf(NotFoundException.class);
		assertThatThrownBy(() -> service.like(other, h.getId())).isInstanceOf(NotFoundException.class);
	}

	@Test
	void like_draftByAdmin_throwsInvalidState() {
		Outfit d = draft("작성중");
		assertThatThrownBy(() -> service.like(admin, d.getId())).isInstanceOf(InvalidStateException.class);
	}

	@Test
	void likeTable_rejectsDuplicateRow() {
		Outfit o = published("공개 코디");
		likes.saveAndFlush(new OutfitLike(o, other));

		assertThatThrownBy(() -> likes.saveAndFlush(new OutfitLike(o, other)))
				.isInstanceOf(DataIntegrityViolationException.class);
		assertThat(likes.count()).isEqualTo(1);
	}

	// ---------- copy ----------

	@Test
	void copy_published_createsDraftOwnedByActor_withSameItems() {
		Outfit original = published("여름 코디");

		Outfit copy = service.copy(other, original.getId());

		assertThat(copy.getId()).isNotEqualTo(original.getId());
		assertThat(copy.getStatus()).isEqualTo(OutfitStatus.DRAFT);
		assertThat(copy.getOwner().getId()).isEqualTo(other.getId());
		assertThat(copy.getTitle()).isEqualTo("(복사) 여름 코디");
		assertThat(copy.getItems()).hasSize(2);
		assertThat(copy.getItems()).extracting(OutfitItem::getCategory)
				.containsExactly(Category.TOP, Category.BOTTOM);
		assertThat(copy.getItems()).extracting(OutfitItem::getImageUrl)
				.containsExactly("https://img.example.com/t.png", "https://img.example.com/b.png");
		assertThat(copy.getItems()).extracting(OutfitItem::getId)
				.doesNotContainAnyElementsOf(original.getItems().stream().map(OutfitItem::getId).toList());
		// the original is untouched
		Outfit reloaded = outfits.findById(original.getId()).orElseThrow();
		assertThat(reloaded.getStatus()).isEqualTo(OutfitStatus.PUBLISHED);
		assertThat(reloaded.getItems()).hasSize(2);
	}

	@Test
	void copy_longTitle_isCutTo50Chars() {
		Outfit original = published("가".repeat(50));
		Outfit copy = service.copy(other, original.getId());
		assertThat(copy.getTitle().length()).isLessThanOrEqualTo(50);
	}

	@Test
	void copy_nonPublishedByOther_throwsNotFound() {
		Outfit d = draft("작성중");
		assertThatThrownBy(() -> service.copy(other, d.getId())).isInstanceOf(NotFoundException.class);
		assertThat(outfits.count()).isEqualTo(1);
	}

	@Test
	void copy_ownHidden_throwsInvalidState() {
		Outfit h = published("숨길 코디");
		service.hide(owner, h.getId());
		assertThatThrownBy(() -> service.copy(owner, h.getId())).isInstanceOf(InvalidStateException.class);
	}

	@Test
	void copy_failureMidway_rollsBackEverything() {
		Outfit original = published("원본");
		long outfitsBefore = outfits.count();
		doThrow(new IllegalStateException("simulated failure while saving items"))
				.when(itemRepository).saveAll(anyList());

		assertThatThrownBy(() -> service.copy(other, original.getId()))
				.isInstanceOf(IllegalStateException.class);

		assertThat(outfits.count()).isEqualTo(outfitsBefore);
		assertThat(service.listMine(other)).isEmpty();
	}
}
