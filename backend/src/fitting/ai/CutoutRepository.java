package fitting.ai;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface CutoutRepository extends JpaRepository<Cutout, Long> {

	Optional<Cutout> findByCode(String code);

	/** Ids of one user's cut-outs, newest first. */
	@Query("select c.id from Cutout c where c.userId = ?1 order by c.id desc")
	List<Long> idsNewestFirst(Long userId);

	/** A copy of an outfit shows the same picture, so a cut-out that an outfit item still uses is never deleted here. */
	@Modifying
	@Transactional
	@Query("delete from Cutout c where c.id in :ids and not exists "
			+ "(select 1 from OutfitItem i where i.imageUrl = concat('/api/cutouts/', coalesce(c.code, cast(c.id as string))))")
	void deleteUnused(@Param("ids") Collection<Long> ids);
}
