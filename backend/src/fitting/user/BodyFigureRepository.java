package fitting.user;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface BodyFigureRepository extends JpaRepository<BodyFigure, Long> {

	List<BodyFigure> findByUserIdOrderById(Long userId);

	Optional<BodyFigure> findByIdAndUserId(Long id, Long userId);

	long countByUserId(Long userId);

	void deleteByUserId(Long userId);
}
