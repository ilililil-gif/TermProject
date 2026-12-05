package com.fitting.outfit;

import java.time.Instant;

import com.fitting.user.User;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/** One user's like of one outfit. The unique constraint is the last line of defence against duplicates, even for concurrent requests. */
@Entity
@Table(name = "outfit_likes", uniqueConstraints = @UniqueConstraint(name = "uk_outfit_like", columnNames = {
		"outfit_id", "user_id" }))
public class OutfitLike {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "outfit_id")
	private Outfit outfit;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id")
	private User user;

	@Column(nullable = false)
	private Instant createdAt = Instant.now();

	protected OutfitLike() {
	}

	public OutfitLike(Outfit outfit, User user) {
		this.outfit = outfit;
		this.user = user;
	}

	public Long getId() {
		return id;
	}
}
