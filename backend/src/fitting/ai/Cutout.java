package fitting.ai;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;

/**
 * A garment picture the AI cut out of a photo (transparent background). It is shown in outfits, also public ones, so
 * anyone who has its address may fetch it; only its maker may create it. The address carries a random code, so other
 * people's pictures cannot be found by counting.
 */
@Entity
@Table(name = "cutouts", indexes = @Index(name = "ix_cutouts_user", columnList = "userId"))
public class Cutout {

	/** An address of a cut-out: the random code, or the number for one made before there were codes. */
	public static final String PATH_PATTERN = "/api/cutouts/([0-9]{1,18}|[0-9a-f-]{36})";

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false)
	private Long userId;

	// Nullable only so the column can be added to an existing table.
	@Column(unique = true, length = 36)
	private String code;

	@Lob
	@Column(nullable = false)
	private byte[] picture;

	@Column(nullable = false)
	private Instant createdAt;

	protected Cutout() {
	}

	public Cutout(Long userId, byte[] picture, Instant createdAt) {
		this.userId = userId;
		this.code = UUID.randomUUID().toString();
		this.picture = picture;
		this.createdAt = createdAt;
	}

	public Long getId() {
		return id;
	}

	public String getCode() {
		return code;
	}

	/** The last part of this picture's address. */
	public String ref() {
		return code != null ? code : String.valueOf(id);
	}

	public byte[] getPicture() {
		return picture;
	}
}
