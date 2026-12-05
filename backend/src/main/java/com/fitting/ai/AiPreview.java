package com.fitting.ai;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

/** One successful AI preview. Rows are only used to count a user's previews per day; the picture itself is not stored. */
@Entity
@Table(name = "ai_previews", indexes = @Index(name = "ix_ai_previews_user_time", columnList = "userId, createdAt"))
public class AiPreview {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false)
	private Long userId;

	@Column(nullable = false)
	private Long outfitId;

	@Column(nullable = false)
	private Instant createdAt;

	protected AiPreview() {
	}

	public AiPreview(Long userId, Long outfitId, Instant createdAt) {
		this.userId = userId;
		this.outfitId = outfitId;
		this.createdAt = createdAt;
	}
}
