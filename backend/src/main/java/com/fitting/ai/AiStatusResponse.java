package com.fitting.ai;

/** enabled=false means no API key on this server: the screen disables the button. */
public record AiStatusResponse(boolean enabled, int dailyLimit, int remainingToday) {
}
