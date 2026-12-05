package com.fitting.outfit;

import java.time.Instant;
import java.util.List;

public record OutfitResponse(Long id, String title, OutfitStatus status, Long ownerId, String ownerName,
		List<OutfitItemResponse> items, long likeCount, boolean likedByMe, Instant createdAt) {

	public static OutfitResponse from(Outfit outfit, long likeCount, boolean likedByMe) {
		return new OutfitResponse(outfit.getId(), outfit.getTitle(), outfit.getStatus(), outfit.getOwner().getId(),
				outfit.getOwner().getUsername(), outfit.getItems().stream().map(OutfitItemResponse::from).toList(),
				likeCount, likedByMe, outfit.getCreatedAt());
	}
}
