package fitting.ai;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import fitting.common.CurrentUser;
import fitting.ai.AiDtos.AiPictureResponse;
import fitting.ai.AiDtos.AiPictureSummary;
import fitting.ai.AiDtos.AiPreviewRequest;
import fitting.ai.AiDtos.AiPreviewResponse;
import fitting.ai.AiDtos.AiStatusResponse;
import fitting.ai.AiDtos.CutoutRequest;
import fitting.ai.AiDtos.CutoutResponse;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api")
public class AiPreviewController {

	private final AiPreviewService service;
	private final CurrentUser currentUser;

	private final AiPictureService pictures;
	private final CutoutService cutouts;

	public AiPreviewController(AiPreviewService service, AiPictureService pictures, CurrentUser currentUser, CutoutService cutouts) {
		this.cutouts = cutouts;
		this.pictures = pictures;
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/ai/status")
	public AiStatusResponse status() {
		return service.status(currentUser.require());
	}

	@GetMapping("/ai/pictures")
	public List<AiPictureSummary> pictures() {
		return pictures.list(currentUser.require());
	}

	@GetMapping("/ai/pictures/{id}")
	public AiPictureResponse picture(@PathVariable Long id) {
		return pictures.get(currentUser.require(), id);
	}

	@DeleteMapping("/ai/pictures/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deletePicture(@PathVariable Long id) {
		pictures.delete(currentUser.require(), id);
	}

	@PostMapping("/ai/cutout")
	public CutoutResponse cutout(@RequestBody CutoutRequest request) {
		return new CutoutResponse(cutouts.make(currentUser.require(), request.imageUrl(), request.category()));
	}

	/** Public: the picture is part of outfits that anyone may see. */
	@GetMapping("/cutouts/{ref}")
	public ResponseEntity<byte[]> cutout(@PathVariable String ref) {
		return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG)
				.cacheControl(CacheControl.maxAge(7, TimeUnit.DAYS).cachePublic()).body(cutouts.picture(ref));
	}

	@PostMapping("/outfits/{id}/ai-preview")
	public AiPreviewResponse preview(@PathVariable Long id, @RequestBody(required = false) AiPreviewRequest request) {
		return service.preview(currentUser.require(), id, request);
	}
}
