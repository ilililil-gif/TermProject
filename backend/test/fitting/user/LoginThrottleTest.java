package fitting.user;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import org.junit.jupiter.api.Test;

import fitting.common.ApiException.QuotaExceededException;

class LoginThrottleTest {

	/** A clock the test can move forward. */
	static class MovingClock extends Clock {
		Instant now = Instant.parse("2026-12-11T00:00:00Z");

		@Override
		public ZoneId getZone() {
			return ZoneId.of("UTC");
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}

		@Override
		public Instant instant() {
			return now;
		}
	}

	@Test
	void acquire_countsEachTryBeforeThePasswordIsChecked() {
		LoginThrottle throttle = new LoginThrottle(Clock.systemUTC());
		for (int i = 0; i < LoginThrottle.MAX_FAILS; i++) {
			throttle.acquire("a");
		}

		assertThatThrownBy(() -> throttle.acquire("a")).isInstanceOf(QuotaExceededException.class);
	}

	@Test
	void locksAfterFiveFailures_opensAfterAMinute_andASuccessStartsOver() {
		MovingClock clock = new MovingClock();
		LoginThrottle throttle = new LoginThrottle(clock);
		for (int i = 0; i < LoginThrottle.MAX_FAILS - 1; i++) {
			throttle.failed("a");
		}
		assertThatCode(() -> throttle.check("a")).doesNotThrowAnyException();

		throttle.failed("a");
		assertThatThrownBy(() -> throttle.check("a")).isInstanceOf(QuotaExceededException.class);
		assertThatCode(() -> throttle.check("b")).doesNotThrowAnyException();

		clock.now = clock.now.plus(LoginThrottle.LOCK).plusSeconds(1);
		assertThatCode(() -> throttle.check("a")).doesNotThrowAnyException();

		for (int i = 0; i < LoginThrottle.MAX_FAILS - 1; i++) {
			throttle.failed("a");
		}
		throttle.succeeded("a");
		throttle.failed("a");
		assertThatCode(() -> throttle.check("a")).doesNotThrowAnyException();
	}
}
