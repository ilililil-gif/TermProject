package fitting.ai;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CutoutRepository extends JpaRepository<Cutout, Long> {

	void deleteByUserId(Long userId);
}
