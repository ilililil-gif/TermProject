package fitting.outfit;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

import fitting.user.User;

import jakarta.persistence.CascadeType;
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
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import fitting.common.ApiException.InvalidStateException;

/** An outfit and its status transitions. Who may act is decided in OutfitService; what the status allows is decided here. */
@Entity
@Table(name = "outfits")
public class Outfit {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.EAGER, optional = false)
	@JoinColumn(name = "owner_id")
	private User owner;

	@Column(nullable = false, length = 50)
	private String title;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private OutfitStatus status;

	// Set when someone other than the owner (an admin) hides the outfit: the owner may not undo that.
	// Nullable so the column can be added to an existing table; null means "not hidden by an admin".
	private Boolean hiddenByAdmin;

	// Set when the outfit was copied from someone else's: such an outfit stays private. Nullable like hiddenByAdmin.
	private Boolean copied;

	// The chosen seasons and styles as comma separated enum names; both are optional, so null means none.
	@Column(length = 40)
	private String seasons;

	@Column(length = 100)
	private String styles;

	@Column(length = 20)
	private String genders;

	@Column(nullable = false)
	private Instant createdAt;

	// At most one item per category, so this list has at most 3 entries: loading it eagerly is cheap.
	@OneToMany(mappedBy = "outfit", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
	@OrderBy("id")
	private List<OutfitItem> items = new ArrayList<>();

	protected Outfit() {
	}

	public Outfit(User owner, String title) {
		this.owner = owner;
		this.title = title;
		this.status = OutfitStatus.DRAFT;
		this.createdAt = Instant.now();
	}

	public void assertEditable() {
		if (status != OutfitStatus.DRAFT) {
			throw new InvalidStateException("임시저장 상태의 코디만 수정할 수 있습니다.");
		}
	}

	/** A published outfit is being looked at by others, so it has to be hidden before it can go away. */
	public void assertDeletable() {
		if (status == OutfitStatus.PUBLISHED) {
			throw new InvalidStateException("공개 중인 코디는 삭제할 수 없습니다. 먼저 비공개로 바꾼 뒤 삭제하세요.");
		}
	}

	public void markCopied() {
		copied = true;
	}

	public boolean isCopy() {
		return Boolean.TRUE.equals(copied);
	}

	public void publish() {
		if (isCopy()) {
			throw new InvalidStateException("가져온 코디는 공개할 수 없습니다.");
		}
		if (status != OutfitStatus.DRAFT) {
			throw new InvalidStateException("임시저장 상태의 코디만 공개로 저장할 수 있습니다.");
		}
		assertComplete("공개하려면");
		status = OutfitStatus.PUBLISHED;
	}

	/** Finishes a temporary save without showing it to anyone. It can be published later with unhide. */
	public void keepPrivate() {
		if (isCopy()) {
			throw new InvalidStateException("가져온 코디는 복사 상태로만 저장됩니다.");
		}
		if (status != OutfitStatus.DRAFT) {
			throw new InvalidStateException("임시저장 상태의 코디만 비공개로 저장할 수 있습니다.");
		}
		assertComplete("저장하려면");
		status = OutfitStatus.HIDDEN;
		hiddenByAdmin = null;
	}

	private void assertComplete(String toDo) {
		if (title == null || title.isBlank() || items.isEmpty()) {
			throw new InvalidStateException(toDo + " 제목과 옷이 1벌 이상 필요합니다.");
		}
	}

	public void hide(boolean byAdmin) {
		if (status != OutfitStatus.PUBLISHED) {
			throw new InvalidStateException("공개된 코디만 숨길 수 있습니다.");
		}
		status = OutfitStatus.HIDDEN;
		hiddenByAdmin = byAdmin;
	}

	public void unhide() {
		if (status != OutfitStatus.HIDDEN) {
			throw new InvalidStateException("비공개 코디만 공개로 바꿀 수 있습니다.");
		}
		if (isHiddenByAdmin()) {
			throw new InvalidStateException("관리자가 숨긴 코디는 다시 공개할 수 없습니다.");
		}
		status = OutfitStatus.PUBLISHED;
		hiddenByAdmin = null;
	}

	public boolean isHiddenByAdmin() {
		return Boolean.TRUE.equals(hiddenByAdmin);
	}

	public void rename(String newTitle) {
		this.title = newTitle;
	}

	/** Replaces the seasons, styles and genders; repeats and blanks are dropped and the order is that of the enum. */
	public void tag(List<Season> newSeasons, List<Style> newStyles, List<Gender> newGenders) {
		seasons = join(newSeasons);
		styles = join(newStyles);
		genders = join(newGenders);
	}

	public List<Season> getSeasons() {
		return split(seasons, Season::valueOf);
	}

	public List<Style> getStyles() {
		return split(styles, Style::valueOf);
	}

	public List<Gender> getGenders() {
		return split(genders, Gender::valueOf);
	}

	private static <E extends Enum<E>> String join(List<E> values) {
		if (values == null) {
			return null;
		}
		String joined = values.stream().filter(Objects::nonNull).distinct().sorted().map(Enum::name)
				.collect(Collectors.joining(","));
		return joined.isEmpty() ? null : joined;
	}

	private static <E> List<E> split(String stored, Function<String, E> parse) {
		return stored == null ? List.of() : Arrays.stream(stored.split(",")).map(parse).toList();
	}

	public void replaceItems(List<OutfitItem> newItems) {
		items.clear();
		for (OutfitItem item : newItems) {
			item.attachTo(this);
			items.add(item);
		}
	}

	public Long getId() {
		return id;
	}

	public User getOwner() {
		return owner;
	}

	public String getTitle() {
		return title;
	}

	public OutfitStatus getStatus() {
		return status;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public List<OutfitItem> getItems() {
		return items;
	}

	/**
	 * DRAFT (temporary save) -> PUBLISHED or HIDDEN (private), then PUBLISHED <-> HIDDEN. Only the owner can go back to
	 * PUBLISHED, and not if an admin hid it. A copy stays a DRAFT.
	 */
	public enum OutfitStatus {
		DRAFT, PUBLISHED, HIDDEN
	}
}
