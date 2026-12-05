package com.fitting.outfit;

import com.fitting.common.ValidationException;

/** How the public feed is ordered. The query parameter uses the lower-case names. */
public enum FeedSort {
	LATEST, POPULAR;

	public static FeedSort parse(String value) {
		for (FeedSort s : values()) {
			if (s.name().equalsIgnoreCase(value)) {
				return s;
			}
		}
		throw new ValidationException("정렬은 latest 또는 popular 만 쓸 수 있습니다.");
	}
}
