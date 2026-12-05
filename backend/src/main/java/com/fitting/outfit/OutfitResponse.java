package com.fitting.outfit;

import java.time.Instant;
import java.util.List;

public record OutfitResponse(Long id, String title, OutfitStatus status, Long ownerId, String ownerName,
		List<OutfitItemResponse> items, long likeCount, boolean likedByMe, Instant createdAt) {
}
