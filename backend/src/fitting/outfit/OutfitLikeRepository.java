package fitting.outfit;

import org.springframework.data.jpa.repository.JpaRepository;

public interface OutfitLikeRepository extends JpaRepository<OutfitLike, Long> {

	boolean existsByOutfitIdAndUserId(Long outfitId, Long userId);

	long countByOutfitId(Long outfitId);

	// Derived delete: loads and removes each like, so likes already loaded in this transaction are removed too.
	void deleteByOutfitId(Long outfitId);

	void deleteByUserId(Long userId);

	void deleteByOutfitIdAndUserId(Long outfitId, Long userId);
}
