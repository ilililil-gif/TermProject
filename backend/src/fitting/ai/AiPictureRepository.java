package fitting.ai;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import fitting.ai.AiDtos.AiPictureSummary;

public interface AiPictureRepository extends JpaRepository<AiPicture, Long> {

	/** Newest first, without the picture bytes. */
	@Query("select new fitting.ai.AiDtos$AiPictureSummary(p.id, p.outfitId, p.outfitTitle, p.bodyName, p.createdAt) "
			+ "from AiPicture p where p.userId = ?1 order by p.createdAt desc, p.id desc")
	List<AiPictureSummary> summariesOf(Long userId);

	Optional<AiPicture> findByIdAndUserId(Long id, Long userId);

	/** Ids of one user's pictures, newest first. */
	@Query("select p.id from AiPicture p where p.userId = ?1 order by p.createdAt desc, p.id desc")
	List<Long> idsNewestFirst(Long userId);

	void deleteByUserId(Long userId);
}
