package fitting.ai;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import fitting.common.CurrentUser;
import fitting.ai.AiDtos.AiPreviewResponse;
import fitting.ai.AiDtos.AiStatusResponse;

@RestController
@RequestMapping("/api")
public class AiPreviewController {

	private final AiPreviewService service;
	private final CurrentUser currentUser;

	public AiPreviewController(AiPreviewService service, CurrentUser currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/ai/status")
	public AiStatusResponse status() {
		return service.status(currentUser.require());
	}

	@PostMapping("/outfits/{id}/ai-preview")
	public AiPreviewResponse preview(@PathVariable Long id) {
		return service.preview(currentUser.require(), id);
	}
}
