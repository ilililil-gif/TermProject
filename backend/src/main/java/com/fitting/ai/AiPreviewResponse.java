package com.fitting.ai;

/** The generated picture, base64 encoded, and how many previews the user may still make today. */
public record AiPreviewResponse(String mimeType, String imageBase64, int remainingToday) {
}
