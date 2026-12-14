package fitting.user;

import java.util.List;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import fitting.ai.AiPictureRepository;
import fitting.common.ApiException.UnauthorizedException;
import fitting.common.ApiException.ValidationException;
import fitting.outfit.OutfitService;
import fitting.user.AuthDtos.DeleteAccountRequest;
import fitting.user.AuthDtos.PasswordChangeRequest;

/**
 * What a logged-in user does to their own account. Both actions ask for the password again, so a browser left logged
 * in is not enough. A wrong password is a 400, not a 401: the screen treats 401 as "your login expired" and logs out.
 */
@Service
@Transactional
public class AccountService {

	private final UserRepository users;
	private final PasswordEncoder encoder;
	private final OutfitService outfits;
	private final AiPictureRepository aiPictures;
	private final fitting.ai.CutoutRepository cutouts;
	private final BodyFigureRepository figures;

	public AccountService(UserRepository users, PasswordEncoder encoder, OutfitService outfits,
			AiPictureRepository aiPictures,
			BodyFigureRepository figures, fitting.ai.CutoutRepository cutouts) {
		this.cutouts = cutouts;
		this.figures = figures;
		this.aiPictures = aiPictures;
		this.users = users;
		this.encoder = encoder;
		this.outfits = outfits;
	}

	/** Tokens issued before the change stay valid until they expire: the server keeps no token list. */
	public User changePassword(User actor, PasswordChangeRequest request) {
		User user = reload(actor);
		requirePassword(user, request.currentPassword(), "현재 비밀번호가 올바르지 않습니다.");
		if (AuthService.tooLongForBcrypt(request.newPassword())) {
			throw new ValidationException("새 비밀번호가 너무 깁니다(영문 기준 72자, 한글은 24자 이내).");
		}
		user.changePassword(encoder.encode(request.newPassword()));
		return user;
	}

	/** Removes the account and everything that belongs to it, all or nothing. */
	public void delete(User actor, DeleteAccountRequest request) {
		User user = reload(actor);
		requirePassword(user, request.password(), "비밀번호가 올바르지 않습니다.");
		outfits.deleteAllOf(user);
		// ai_previews rows stay on purpose: they feed the server-wide daily count, which must not drop when an account is deleted
		figures.deleteByUserId(user.getId());
		aiPictures.deleteByUserId(user.getId());
		List<Long> madeCutouts = cutouts.idsNewestFirst(user.getId());
		if (!madeCutouts.isEmpty()) {
			cutouts.deleteUnused(madeCutouts);
		}
		users.delete(user);
	}

	private User reload(User actor) {
		return users.findById(actor.getId()).orElseThrow(UnauthorizedException::new);
	}

	private void requirePassword(User user, String password, String message) {
		if (AuthService.tooLongForBcrypt(password) || !encoder.matches(password, user.getPasswordHash())) {
			throw new ValidationException(message);
		}
	}
}
