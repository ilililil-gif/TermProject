package fitting.ai;

import java.time.Instant;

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
 * anyone may fetch it by its number; only its maker may create it.
 */
@Entity
@Table(name = "cutouts", indexes = @Index(name = "ix_cutouts_user", columnList = "userId"))
public class Cutout {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false)
	private Long userId;

	@Lob
	@Column(nullable = false)
	private byte[] picture;

	@Column(nullable = false)
	private Instant createdAt;

	protected Cutout() {
	}

	public Cutout(Long userId, byte[] picture, Instant createdAt) {
		this.userId = userId;
		this.picture = picture;
		this.createdAt = createdAt;
	}

	public Long getId() {
		return id;
	}

	public byte[] getPicture() {
		return picture;
	}
}
