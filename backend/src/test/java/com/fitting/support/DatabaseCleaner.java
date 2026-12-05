package com.fitting.support;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import com.fitting.ai.AiPreviewRepository;
import com.fitting.outfit.OutfitLikeRepository;
import com.fitting.outfit.OutfitRepository;
import com.fitting.user.UserRepository;

/**
 * Tests that commit data share one in-memory database, so each one starts by emptying it,
 * children first (likes and outfits point at users).
 */
@Component
public class DatabaseCleaner {

	@Autowired
	AiPreviewRepository aiPreviews;
	@Autowired
	OutfitLikeRepository likes;
	@Autowired
	OutfitRepository outfits;
	@Autowired
	UserRepository users;

	public void clear() {
		aiPreviews.deleteAll();
		likes.deleteAll();
		outfits.deleteAll();
		users.deleteAll();
	}
}
