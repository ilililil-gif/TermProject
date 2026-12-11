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
 * A kept AI picture of an outfit on the user's own figure. Private to that user. Separate from AiPreview (the daily
 * count), so deleting a picture gives no try back. The outfit is remembered by id and title only, not as a foreign key:
 * the picture stays when the outfit is deleted.
 */
@Entity
@Table(name = "ai_pictures", indexes = @Index(name = "ix_ai_pictures_user", columnList = "userId"))
public class AiPicture {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false)
	private Long userId;

	@Column(nullable = false)
	private Long outfitId;

	@Column(nullable = false, length = 50)
	private String outfitTitle;

	// The name of the body at the time, kept even if that body is renamed or deleted. Null for older pictures.
	@Column(length = 20)
	private String bodyName;

	@Column(nullable = false, length = 50)
	private String mimeType;

	@Lob
	@Column(nullable = false)
	private byte[] picture;

	@Column(nullable = false)
	private Instant createdAt;

	protected AiPicture() {
	}

	public AiPicture(Long userId, Long outfitId, String outfitTitle, String bodyName, String mimeType, byte[] picture,
			Instant createdAt) {
		this.bodyName = bodyName;
		this.userId = userId;
		this.outfitId = outfitId;
		this.outfitTitle = outfitTitle;
		this.mimeType = mimeType;
		this.picture = picture;
		this.createdAt = createdAt;
	}

	public String getBodyName() {
		return bodyName;
	}

	public Long getId() {
		return id;
	}

	public String getMimeType() {
		return mimeType;
	}

	public byte[] getPicture() {
		return picture;
	}
}
