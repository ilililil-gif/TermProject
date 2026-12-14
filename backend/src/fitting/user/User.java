package fitting.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "users")
public class User {

	static final int NICKNAME_MAX = 10;

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, unique = true, length = 20)
	private String username;

	// The name others see. Unique ignoring case (checked in AuthService). Nullable only so the column can be added to an
	// existing table.
	@Column(unique = true, length = 10)
	private String nickname;

	@Column(nullable = false)
	private String passwordHash;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private Role role;

	// Goes up with each password change; a token carries the value it was issued with. Nullable only so the column can be
	// added to an existing table (null means 0).
	private Integer passwordVersion;

	protected User() {
	}

	/** For accounts made without choosing a nickname (the seed accounts): it starts as the username. */
	public User(String username, String passwordHash, Role role) {
		this(username, username.substring(0, Math.min(username.length(), NICKNAME_MAX)), passwordHash, role);
	}

	public User(String username, String nickname, String passwordHash, Role role) {
		this.nickname = nickname;
		this.username = username;
		this.passwordHash = passwordHash;
		this.role = role;
	}

	public Long getId() {
		return id;
	}

	public String getUsername() {
		return username;
	}

	public String getNickname() {
		return nickname;
	}

	void setNickname(String nickname) {
		this.nickname = nickname;
	}

	public String getPasswordHash() {
		return passwordHash;
	}

	public void changePassword(String newHash) {
		this.passwordHash = newHash;
		this.passwordVersion = getPasswordVersion() + 1;
	}

	public int getPasswordVersion() {
		return passwordVersion == null ? 0 : passwordVersion;
	}

	public Role getRole() {
		return role;
	}

	public enum Role {
		USER, ADMIN
	}
}
