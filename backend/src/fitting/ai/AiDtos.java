package fitting.ai;

/** What the AI preview endpoints send back. */
public final class AiDtos {

	private AiDtos() {
	}

	/** The generated picture, base64 encoded, and how many previews the user may still make today. */
	public record AiPreviewResponse(String mimeType, String imageBase64, int remainingToday) {
	}

	/** enabled=false means no API key on this server: the screen disables the button. */
	public record AiStatusResponse(boolean enabled, int dailyLimit, int remainingToday) {
	}
}
