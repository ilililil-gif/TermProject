package fitting.outfit;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import fitting.user.User;
import fitting.common.ApiException.DuplicateException;
import fitting.common.ApiException.ForbiddenException;
import fitting.common.ApiException.InvalidStateException;
import fitting.common.ApiException.NotFoundException;
import fitting.common.ApiException.ValidationException;
import fitting.outfit.OutfitDtos.OutfitItemRequest;
import fitting.outfit.OutfitDtos.OutfitRequest;
import fitting.outfit.Outfit.OutfitStatus;
import fitting.outfit.OutfitItem.Category;
import fitting.user.User.Role;

/**
 * The rules of the outfit workflow. The UI hides buttons for convenience, but every rule is enforced here.
 *
 * Order of checks for an action on someone's outfit: it exists (404) -> the actor may do this (403)
 * -> the outfit's status allows it (409). Reading differs: a non-owner may only see PUBLISHED outfits,
 * and everything else looks like it does not exist (404).
 */
@Service
@Transactional
public class OutfitService {

	static final String COPY_PREFIX = "(복사) ";
	static final int PAGE_SIZE = 20;
	static final int MAX_TITLE = 50;
	static final int MAX_ITEM_TITLE = 200;
	static final int MAX_URL = 1000;
	static final double MIN_SCALE = 0.05;
	static final double MAX_SCALE = 2.0;

	private final OutfitRepository outfits;
	private final OutfitItemRepository itemRepository;
	private final OutfitLikeRepository likes;

	public OutfitService(OutfitRepository outfits, OutfitItemRepository itemRepository, OutfitLikeRepository likes) {
		this.outfits = outfits;
		this.itemRepository = itemRepository;
		this.likes = likes;
	}

	public Outfit create(User actor, OutfitRequest request) {
		validate(request);
		Outfit outfit = new Outfit(actor, request.title().strip());
		outfit.replaceItems(toItems(request));
		return outfits.save(outfit);
	}

	public Outfit update(User actor, Long id, OutfitRequest request) {
		Outfit outfit = load(id);
		requireOwner(actor, outfit, "본인의 코디만 수정할 수 있습니다.");
		outfit.assertEditable();
		validate(request);
		outfit.rename(request.title().strip());
		outfit.replaceItems(toItems(request));
		return outfit;
	}

	public void delete(User actor, Long id) {
		Outfit outfit = load(id);
		requireOwner(actor, outfit, "본인의 코디만 삭제할 수 있습니다.");
		outfit.assertDeletable();
		// Same transaction: if deleting the outfit fails, its likes come back too.
		likes.deleteByOutfitId(outfit.getId());
		outfits.delete(outfit);
	}

	public Outfit publish(User actor, Long id) {
		Outfit outfit = load(id);
		requireOwner(actor, outfit, "본인의 코디만 공개할 수 있습니다.");
		outfit.publish();
		return outfit;
	}

	public Outfit hide(User actor, Long id) {
		Outfit outfit = load(id);
		boolean owner = isOwner(actor, outfit);
		if (!owner && actor.getRole() != Role.ADMIN) {
			throw new ForbiddenException("작성자 또는 관리자만 숨길 수 있습니다.");
		}
		outfit.hide(!owner);
		return outfit;
	}

	public Outfit unhide(User actor, Long id) {
		Outfit outfit = load(id);
		requireOwner(actor, outfit, "본인의 코디만 다시 공개할 수 있습니다.");
		outfit.unhide();
		return outfit;
	}

	/** Returns the like count after this like. A second like by the same user is a DuplicateException. */
	public long like(User actor, Long id) {
		Outfit outfit = getVisible(actor, id);
		if (isOwner(actor, outfit)) {
			throw new ForbiddenException("본인 코디에는 좋아요를 누를 수 없습니다.");
		}
		if (outfit.getStatus() != OutfitStatus.PUBLISHED) {
			throw new InvalidStateException("공개된 코디에만 좋아요를 누를 수 있습니다.");
		}
		if (likes.existsByOutfitIdAndUserId(id, actor.getId())) {
			throw new DuplicateException("이미 좋아요를 눌렀습니다.");
		}
		try {
			likes.saveAndFlush(new OutfitLike(outfit, actor));
		} catch (DataIntegrityViolationException e) {
			// Two identical requests raced past the check above; the unique constraint stopped the second one.
			throw new DuplicateException("이미 좋아요를 눌렀습니다.");
		}
		return likes.countByOutfitId(id);
	}

	/**
	 * Copies a published outfit and its items into a new DRAFT of the actor. The outfit row and the item rows
	 * are written separately, so this must be one transaction: if saving the items fails, the new outfit
	 * must not stay behind without them.
	 */
	public Outfit copy(User actor, Long id) {
		Outfit original = getVisible(actor, id);
		if (original.getStatus() != OutfitStatus.PUBLISHED) {
			throw new InvalidStateException("공개된 코디만 가져올 수 있습니다.");
		}
		String title = COPY_PREFIX + original.getTitle();
		if (title.length() > MAX_TITLE) {
			title = title.substring(0, MAX_TITLE);
		}
		Outfit copy = outfits.saveAndFlush(new Outfit(actor, title));
		List<OutfitItem> items = new ArrayList<>();
		for (OutfitItem source : original.getItems()) {
			OutfitItem item = new OutfitItem(source.getCategory(), source.getTitle(), source.getImageUrl(),
					source.getLinkUrl(), source.getPrice(), source.getX(), source.getY(), source.getScale());
			item.attachTo(copy);
			items.add(item);
		}
		itemRepository.saveAll(items);
		copy.replaceItems(items);
		return copy;
	}

	@Transactional(readOnly = true)
	public long likeCount(Long outfitId) {
		return likes.countByOutfitId(outfitId);
	}

	@Transactional(readOnly = true)
	public boolean isLikedBy(Long outfitId, Long userId) {
		return userId != null && likes.existsByOutfitIdAndUserId(outfitId, userId);
	}

	/** {@code actor} is null for an anonymous visitor, who can see published outfits only. */
	@Transactional(readOnly = true)
	public Outfit getVisible(User actor, Long id) {
		Outfit outfit = load(id);
		if (!canSee(actor, outfit)) {
			throw new NotFoundException("코디를 찾을 수 없습니다.");
		}
		return outfit;
	}

	@Transactional(readOnly = true)
	public List<Outfit> listMine(User actor) {
		return outfits.findByOwnerIdOrderByIdDesc(actor.getId());
	}

	@Transactional(readOnly = true)
	public List<Outfit> listPublic(int page, FeedSort sort) {
		int safePage = Math.max(0, page);
		if (sort == FeedSort.POPULAR) {
			return outfits.findByStatusMostLiked(OutfitStatus.PUBLISHED, PageRequest.of(safePage, PAGE_SIZE));
		}
		return outfits.findByStatus(OutfitStatus.PUBLISHED,
				PageRequest.of(safePage, PAGE_SIZE, Sort.by(Sort.Direction.DESC, "createdAt", "id")));
	}

	// ---------- helpers ----------

	Outfit load(Long id) {
		return outfits.findById(id).orElseThrow(() -> new NotFoundException("코디를 찾을 수 없습니다."));
	}

	static boolean isOwner(User actor, Outfit outfit) {
		return outfit.getOwner().getId().equals(actor.getId());
	}

	static boolean canSee(User actor, Outfit outfit) {
		if (outfit.getStatus() == OutfitStatus.PUBLISHED) {
			return true;
		}
		return actor != null && (isOwner(actor, outfit) || actor.getRole() == Role.ADMIN);
	}

	private static void requireOwner(User actor, Outfit outfit, String message) {
		if (!isOwner(actor, outfit)) {
			throw new ForbiddenException(message);
		}
	}

	private static List<OutfitItem> toItems(OutfitRequest request) {
		List<OutfitItem> items = new ArrayList<>();
		if (request.items() != null) {
			for (OutfitItemRequest r : request.items()) {
				items.add(new OutfitItem(r.category(), r.title().strip(), r.imageUrl(), blankToNull(r.linkUrl()),
						r.price(), r.x(), r.y(), r.scale()));
			}
		}
		return items;
	}

	private static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value;
	}

	private static void validate(OutfitRequest request) {
		if (request == null || request.title() == null || request.title().isBlank()) {
			throw new ValidationException("제목을 입력하세요.");
		}
		if (request.title().strip().length() > MAX_TITLE) {
			throw new ValidationException("제목은 " + MAX_TITLE + "자 이하여야 합니다.");
		}
		if (request.items() == null) {
			return;
		}
		Set<Category> seen = EnumSet.noneOf(Category.class);
		for (OutfitItemRequest item : request.items()) {
			validate(item);
			if (!seen.add(item.category())) {
				throw new ValidationException("같은 종류의 옷은 하나만 담을 수 있습니다.");
			}
		}
	}

	private static void validate(OutfitItemRequest item) {
		if (item == null || item.category() == null) {
			throw new ValidationException("옷의 종류가 필요합니다.");
		}
		if (item.title() == null || item.title().isBlank() || item.title().strip().length() > MAX_ITEM_TITLE) {
			throw new ValidationException("옷 이름은 1~" + MAX_ITEM_TITLE + "자여야 합니다.");
		}
		// The image is shown with <img src>, so only https pictures or our own bundled /demo/ pictures are accepted.
		String image = item.imageUrl();
		boolean imageOk = image != null && image.length() <= MAX_URL
				&& (image.startsWith("https://") || image.startsWith("/demo/"));
		if (!imageOk) {
			throw new ValidationException("옷 이미지 주소가 올바르지 않습니다.");
		}
		// The link is shown as <a href>, so anything but https (javascript:, data:, http:) is refused.
		String link = item.linkUrl();
		if (link != null && !link.isBlank() && (link.length() > MAX_URL || !link.startsWith("https://"))) {
			throw new ValidationException("상품 링크는 https 주소여야 합니다.");
		}
		if (item.price() != null && item.price() < 0) {
			throw new ValidationException("가격은 0 이상이어야 합니다.");
		}
		// Written as "not in range" so that NaN (every comparison false) is rejected too.
		if (!(item.x() >= 0 && item.x() <= 1) || !(item.y() >= 0 && item.y() <= 1)) {
			throw new ValidationException("옷 위치는 마네킹 안(0~1)이어야 합니다.");
		}
		if (!(item.scale() >= MIN_SCALE && item.scale() <= MAX_SCALE)) {
			throw new ValidationException("옷 크기는 " + MIN_SCALE + "~" + MAX_SCALE + " 사이여야 합니다.");
		}
	}

	/** How the public feed is ordered. The query parameter uses the lower-case names. */
	public enum FeedSort {
		LATEST, POPULAR;

		public static FeedSort parse(String value) {
			for (FeedSort s : values()) {
				if (s.name().equalsIgnoreCase(value)) {
					return s;
				}
			}
			throw new ValidationException("정렬은 latest 또는 popular 만 쓸 수 있습니다.");
		}
	}
}
