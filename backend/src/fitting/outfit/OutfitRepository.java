package fitting.outfit;

import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import fitting.outfit.Outfit.OutfitStatus;

public interface OutfitRepository extends JpaRepository<Outfit, Long> {

	List<Outfit> findByOwnerIdOrderByIdDesc(Long ownerId);

	List<Outfit> findByOwnerIdOrderByIdDesc(Long ownerId, Pageable page);

	/** Outfits an admin hid, newest first. */
	List<Outfit> findByStatusAndHiddenByAdminTrueOrderByCreatedAtDescIdDesc(OutfitStatus status, Pageable page);

	/**
	 * What both feed queries select. locate() is used instead of like, so "%" or "_" in a search word mean themselves.
	 */
	String FEED = """
			select o from Outfit o where o.status = :status and (:ownerId is null or o.owner.id = :ownerId)
			and (:word = '' or (:inTitle = true and locate(lower(:word), lower(o.title)) > 0)
					or (:inItem = true and exists (select 1 from OutfitItem i where i.outfit = o
							and locate(lower(:word), lower(i.title)) > 0)))
			""";

	/** The pageable carries the order. */
	@Query(FEED)
	List<Outfit> findFeed(@Param("status") OutfitStatus status, @Param("ownerId") Long ownerId,
			@Param("word") String word, @Param("inTitle") boolean inTitle, @Param("inItem") boolean inItem,
			Pageable pageable);

	/** Most liked first; ties go to the newer outfit. The pageable must not carry its own sort. */
	@Query(FEED + " order by (select count(l) from OutfitLike l where l.outfit = o) desc, o.createdAt desc, o.id desc")
	List<Outfit> findFeedMostLiked(@Param("status") OutfitStatus status, @Param("ownerId") Long ownerId,
			@Param("word") String word, @Param("inTitle") boolean inTitle, @Param("inItem") boolean inItem,
			Pageable pageable);

	/** Outfits this user liked that are in the given status, most recently liked first. */
	@Query("""
			select o from OutfitLike l join l.outfit o where l.user.id = :userId and o.status = :status
			order by l.createdAt desc, l.id desc""")
	List<Outfit> findLikedBy(@Param("userId") Long userId, @Param("status") OutfitStatus status);
}
