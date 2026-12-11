package fitting.outfit;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OutfitLikeRepository extends JpaRepository<OutfitLike, Long> {

	boolean existsByOutfitIdAndUserId(Long outfitId, Long userId);

	/** One row per liked outfit: {outfit id, number of likes}. Outfits without likes have no row. */
	@Query("select l.outfit.id, count(l) from OutfitLike l where l.outfit.id in :ids group by l.outfit.id")
	List<Object[]> countsOf(@Param("ids") Collection<Long> ids);

	@Query("select l.outfit.id from OutfitLike l where l.user.id = :userId and l.outfit.id in :ids")
	List<Long> likedAmong(@Param("userId") Long userId, @Param("ids") Collection<Long> ids);

	long countByOutfitId(Long outfitId);

	// Derived delete: loads and removes each like, so likes already loaded in this transaction are removed too.
	void deleteByOutfitId(Long outfitId);

	void deleteByUserId(Long userId);

	void deleteByOutfitIdAndUserId(Long outfitId, Long userId);
}
