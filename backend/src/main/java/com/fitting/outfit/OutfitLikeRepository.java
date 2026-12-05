package com.fitting.outfit;

import org.springframework.data.jpa.repository.JpaRepository;

public interface OutfitLikeRepository extends JpaRepository<OutfitLike, Long> {

	boolean existsByOutfitIdAndUserId(Long outfitId, Long userId);

	long countByOutfitId(Long outfitId);
}
