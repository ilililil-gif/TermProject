package fitting.outfit;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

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
			throw new InvalidStateException("작성중인 코디만 수정할 수 있습니다.");
		}
	}

	/** A published outfit is being looked at by others, so it has to be hidden before it can go away. */
	public void assertDeletable() {
		if (status == OutfitStatus.PUBLISHED) {
			throw new InvalidStateException("공개 중인 코디는 삭제할 수 없습니다. 먼저 숨긴 뒤 삭제하세요.");
		}
	}

	public void publish() {
		if (status != OutfitStatus.DRAFT) {
			throw new InvalidStateException("작성중인 코디만 공개할 수 있습니다.");
		}
		if (title == null || title.isBlank() || items.isEmpty()) {
			throw new InvalidStateException("공개하려면 제목과 옷이 1벌 이상 필요합니다.");
		}
		status = OutfitStatus.PUBLISHED;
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
			throw new InvalidStateException("숨긴 코디만 다시 공개할 수 있습니다.");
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

	/** DRAFT -> PUBLISHED <-> HIDDEN. Only the owner can go back to PUBLISHED, and only if they hid it themselves. */
	public enum OutfitStatus {
		DRAFT, PUBLISHED, HIDDEN
	}
}
