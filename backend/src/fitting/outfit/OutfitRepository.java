package fitting.outfit;

import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import fitting.outfit.Outfit.OutfitStatus;

public interface OutfitRepository extends JpaRepository<Outfit, Long> {

	List<Outfit> findByOwnerIdOrderByIdDesc(Long ownerId);

	List<Outfit> findByStatus(OutfitStatus status, Pageable pageable);

	/** Most liked first; ties go to the newer outfit. The pageable must not carry its own sort. */
	@Query("""
			select o from Outfit o where o.status = :status
			order by (select count(l) from OutfitLike l where l.outfit = o) desc, o.createdAt desc, o.id desc""")
	List<Outfit> findByStatusMostLiked(@Param("status") OutfitStatus status, Pageable pageable);
}
