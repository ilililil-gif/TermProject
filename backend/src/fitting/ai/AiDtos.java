package fitting.ai;

/** What the AI preview endpoints send back. */
public final class AiDtos {

	private AiDtos() {
	}

	/**
	 * Optional body of the preview request. bodyId picks one of the caller's own saved bodies: a plain one-colour figure
	 * shaped like it is drawn instead of the mannequin (null). color is "black" or (default) "white".
	 */
	public record AiPreviewRequest(Long bodyId, String color, fitting.user.BodyType average) {
	}

	/**
	 * The generated picture, base64 encoded, how many previews the user may still make today, and whether the picture was
	 * kept in the user's own pictures (only ones made on a saved body are).
	 */
	public record AiPreviewResponse(String mimeType, String imageBase64, int remainingToday, boolean saved) {
	}

	/** Which photo to cut, and which kind of garment to keep from it. */
	public record CutoutRequest(String imageUrl, fitting.outfit.OutfitItem.Category category) {
	}

	/** Where the cut-out picture can be loaded from. */
	public record CutoutResponse(String imageUrl) {
	}

	/** A kept picture in the list; the picture itself is fetched one at a time. */
	public record AiPictureSummary(Long id, Long outfitId, String outfitTitle, String bodyName,
			java.time.Instant createdAt) {
	}

	public record AiPictureResponse(String mimeType, String imageBase64) {
	}

	/** enabled=false means no API key on this server: the screen disables the button. */
	public record AiStatusResponse(boolean enabled, int dailyLimit, int remainingToday) {
	}
}
