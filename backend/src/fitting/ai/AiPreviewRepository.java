package fitting.ai;

import java.time.Instant;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AiPreviewRepository extends JpaRepository<AiPreview, Long> {

	long countByUserIdAndCreatedAtGreaterThanEqual(Long userId, Instant since);

	long countByCreatedAtGreaterThanEqual(Instant since);
}
