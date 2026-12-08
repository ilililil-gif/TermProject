package fitting.ai;

import java.util.Base64;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import fitting.ai.AiDtos.AiPictureResponse;
import fitting.ai.AiDtos.AiPictureSummary;
import fitting.common.ApiException.NotFoundException;
import fitting.user.User;

/** Looking at and deleting one's own kept pictures. Someone else's picture looks like it does not exist (404). */
@Service
@Transactional
public class AiPictureService {

	private final AiPictureRepository pictures;

	public AiPictureService(AiPictureRepository pictures) {
		this.pictures = pictures;
	}

	@Transactional(readOnly = true)
	public List<AiPictureSummary> list(User actor) {
		return pictures.summariesOf(actor.getId());
	}

	@Transactional(readOnly = true)
	public AiPictureResponse get(User actor, Long id) {
		AiPicture p = own(actor, id);
		return new AiPictureResponse(p.getMimeType(), Base64.getEncoder().encodeToString(p.getPicture()));
	}

	public void delete(User actor, Long id) {
		pictures.delete(own(actor, id));
	}

	private AiPicture own(User actor, Long id) {
		return pictures.findByIdAndUserId(id, actor.getId())
				.orElseThrow(() -> new NotFoundException("사진을 찾을 수 없습니다."));
	}
}
