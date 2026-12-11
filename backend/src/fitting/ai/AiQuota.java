package fitting.ai;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;

import org.springframework.stereotype.Component;

import fitting.ai.GeminiImageClient.GeminiProperties;
import fitting.common.ApiException.QuotaExceededException;

/**
 * The daily AI limits: one per user and one for the whole server (open signup means many users). A call is reserved
 * before Gemini is asked and given back if it fails, so parallel requests cannot all pass the same check.
 */
@Component
public class AiQuota {

	private final AiPreviewRepository previews;
	private final GeminiProperties properties;
	private final Clock clock;

	public AiQuota(AiPreviewRepository previews, GeminiProperties properties, Clock clock) {
		this.previews = previews;
		this.properties = properties;
		this.clock = clock;
	}

	// shortcut: the lock covers this one server process, so it breaks with several servers; then count in one shared database row.
	public synchronized AiPreview reserve(Long userId) {
		Instant since = startOfDay();
		if (previews.countByUserIdAndCreatedAtGreaterThanEqual(userId, since) >= properties.dailyLimit()) {
			throw new QuotaExceededException("오늘의 AI 체형 피팅 횟수(" + properties.dailyLimit() + "회)를 모두 사용했습니다.");
		}
		if (previews.countByCreatedAtGreaterThanEqual(since) >= properties.totalDailyLimit()) {
			throw new QuotaExceededException("오늘 이 서비스의 AI 사용량을 모두 썼습니다. 내일 다시 시도해 주세요.");
		}
		return previews.save(new AiPreview(userId, Instant.now(clock)));
	}

	/** Gives back a reserved call that did not produce a picture. */
	public void release(AiPreview reservation) {
		previews.delete(reservation);
	}

	public int remaining(Long userId) {
		Instant since = startOfDay();
		long mine = properties.dailyLimit() - previews.countByUserIdAndCreatedAtGreaterThanEqual(userId, since);
		long all = properties.totalDailyLimit() - previews.countByCreatedAtGreaterThanEqual(since);
		return (int) Math.max(0, Math.min(mine, all));
	}

	private Instant startOfDay() {
		return LocalDate.now(clock).atStartOfDay(clock.getZone()).toInstant();
	}
}
