package fitting.user;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.stereotype.Component;

import fitting.common.ApiException.QuotaExceededException;

/**
 * Locks a username for a minute after 5 wrong passwords in a row, so a password cannot be guessed at full speed (every
 * guess also costs a slow BCrypt check). Counted per username, not per address: behind the host's proxy every visitor
 * has the same address.
 */
@Component
public class LoginThrottle {

	static final int MAX_FAILS = 5;
	static final Duration LOCK = Duration.ofMinutes(1);
	private static final int MAX_NAMES = 10_000;

	private record Fails(int count, Instant lastAt) {
	}

	private final Clock clock;
	// shortcut: anyone who knows a username can lock it for a minute at a time (admin too); accepted for a course project, use a per-client key or a growing delay if it is abused.
	// shortcut: kept in this process only (a restart or a second server forgets it); the oldest names drop out past MAX_NAMES. Use a shared store with several servers.
	private final Map<String, Fails> fails = new LinkedHashMap<>(16, 0.75f, true) {
		@Override
		protected boolean removeEldestEntry(Map.Entry<String, Fails> eldest) {
			return size() > MAX_NAMES;
		}
	};

	public LoginThrottle(Clock clock) {
		this.clock = clock;
	}

	/** Throws while the username is locked. */
	public synchronized void check(String username) {
		Fails entry = fails.get(username);
		if (entry == null) {
			return;
		}
		if (!Instant.now(clock).isBefore(entry.lastAt().plus(LOCK))) {
			fails.remove(username); // the lock ran out: a fresh set of tries
		} else if (entry.count() >= MAX_FAILS) {
			throw new QuotaExceededException("로그인 시도가 너무 많습니다. 1분 뒤에 다시 시도해 주세요.");
		}
	}

	/**
	 * Checks the lock and counts this try in one step, so that many tries sent at once cannot all pass the check before
	 * any of them is counted. {@link #succeeded} takes the count back.
	 */
	public synchronized void acquire(String username) {
		check(username);
		failed(username);
	}

	public synchronized void failed(String username) {
		fails.merge(username, new Fails(1, Instant.now(clock)), (old, one) -> new Fails(old.count() + 1, one.lastAt()));
	}

	public synchronized void succeeded(String username) {
		fails.remove(username);
	}

	public synchronized void clear() {
		fails.clear();
	}
}
