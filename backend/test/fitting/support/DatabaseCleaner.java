package fitting.support;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import fitting.ai.AiPictureRepository;
import fitting.ai.AiPreviewRepository;
import fitting.ai.CutoutRepository;
import fitting.outfit.OutfitLikeRepository;
import fitting.outfit.OutfitRepository;
import fitting.user.BodyFigureRepository;
import fitting.user.LoginThrottle;
import fitting.user.UserRepository;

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

	@Autowired
	AiPictureRepository aiPictures;

	@Autowired
	BodyFigureRepository figures;

	@Autowired
	CutoutRepository cutouts;

	@Autowired
	LoginThrottle loginThrottle;

	public void clear() {
		loginThrottle.clear();
		figures.deleteAll();
		aiPictures.deleteAll();
		cutouts.deleteAll();
		aiPreviews.deleteAll();
		likes.deleteAll();
		outfits.deleteAll();
		users.deleteAll();
	}
}
