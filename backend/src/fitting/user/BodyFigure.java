package fitting.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

/**
 * One named body a user keeps (their own, a friend's, a parent's). Private: only the owner's endpoints return it. A
 * table of its own, so measurements never travel with the user in login or outfit responses.
 */
@Entity
@Table(name = "body_figures", indexes = @Index(name = "ix_body_figures_user", columnList = "userId"))
public class BodyFigure extends Measurements {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false)
	private Long userId;

	@Column(nullable = false, length = 20)
	private String name;

	protected BodyFigure() {
	}

	public BodyFigure(Long userId, String name, BodyDto values) {
		this.userId = userId;
		this.name = name;
		replace(values);
	}

	public void rename(String newName) {
		this.name = newName;
	}

	public Long getId() {
		return id;
	}

	public String getName() {
		return name;
	}
}
