package fitting.user;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * The old one-body-per-user table. Nothing writes it any more: BodyMigration moves its rows into body_figures at
 * startup. It stays only so that measurements saved earlier are not lost.
 */
@Entity
@Table(name = "body_profiles")
public class BodyProfile extends Measurements {

	@Id
	private Long userId;

	protected BodyProfile() {
	}

	public BodyProfile(Long userId) {
		this.userId = userId;
	}

	Long getUserId() {
		return userId;
	}
}
