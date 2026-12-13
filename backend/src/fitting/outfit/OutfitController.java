package fitting.outfit;

import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import fitting.common.CurrentUser;
import fitting.user.User;
import fitting.outfit.OutfitDtos.OutfitRequest;
import fitting.outfit.OutfitDtos.OutfitResponse;
import fitting.outfit.OutfitService.FeedSort;

/** Thin HTTP layer: every rule lives in OutfitService. */
@RestController
@RequestMapping("/api/outfits")
public class OutfitController {

	private final OutfitService service;
	private final CurrentUser currentUser;

	public OutfitController(OutfitService service, CurrentUser currentUser) {
		this.service = service;
		this.currentUser = currentUser;
	}

	@GetMapping("/mine")
	public List<OutfitResponse> mine(@RequestParam(defaultValue = "10") int limit) {
		User actor = currentUser.require();
		return toResponses(service.listMine(actor, limit), actor);
	}

	@GetMapping("/liked")
	public List<OutfitResponse> liked() {
		User actor = currentUser.require();
		return toResponses(service.listLiked(actor), actor);
	}

	@GetMapping("/hidden")
	public List<OutfitResponse> hidden() {
		User actor = currentUser.require();
		return toResponses(service.listHiddenByAdmin(actor), actor);
	}

	@GetMapping("/public")
	public List<OutfitResponse> publicFeed(@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "latest") String sort, @RequestParam(required = false) Long owner,
			@RequestParam(required = false) String q, @RequestParam(required = false) String by) {
		FeedSort order = FeedSort.parse(sort);
		User actor = currentUser.findOrNull();
		return toResponses(service.listPublic(page, order, owner, q, by), actor);
	}

	@GetMapping("/{id}")
	public OutfitResponse get(@PathVariable Long id) {
		User actor = currentUser.findOrNull();
		return toResponse(service.getVisible(actor, id), actor);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public OutfitResponse create(@RequestBody OutfitRequest request) {
		User actor = currentUser.require();
		return toResponse(service.create(actor, request), actor);
	}

	@PutMapping("/{id}")
	public OutfitResponse update(@PathVariable Long id, @RequestBody OutfitRequest request) {
		User actor = currentUser.require();
		return toResponse(service.update(actor, id, request), actor);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		service.delete(currentUser.require(), id);
	}

	@PostMapping("/{id}/publish")
	public OutfitResponse publish(@PathVariable Long id) {
		User actor = currentUser.require();
		return toResponse(service.publish(actor, id), actor);
	}

	@PostMapping("/{id}/keep-private")
	public OutfitResponse keepPrivate(@PathVariable Long id) {
		User actor = currentUser.require();
		return toResponse(service.keepPrivate(actor, id), actor);
	}

	@PostMapping("/{id}/hide")
	public OutfitResponse hide(@PathVariable Long id) {
		User actor = currentUser.require();
		return toResponse(service.hide(actor, id), actor);
	}

	@PostMapping("/{id}/unhide")
	public OutfitResponse unhide(@PathVariable Long id) {
		User actor = currentUser.require();
		return toResponse(service.unhide(actor, id), actor);
	}

	@PostMapping("/{id}/like")
	@ResponseStatus(HttpStatus.CREATED)
	public OutfitResponse like(@PathVariable Long id) {
		User actor = currentUser.require();
		service.like(actor, id);
		return toResponse(service.getVisible(actor, id), actor);
	}

	@DeleteMapping("/{id}/like")
	public OutfitResponse unlike(@PathVariable Long id) {
		User actor = currentUser.require();
		service.unlike(actor, id);
		return toResponse(service.getVisible(actor, id), actor);
	}

	@PostMapping("/{id}/copy")
	@ResponseStatus(HttpStatus.CREATED)
	public OutfitResponse copy(@PathVariable Long id) {
		User actor = currentUser.require();
		return toResponse(service.copy(actor, id), actor);
	}

	// A list takes its like counts with two queries in all, not two per outfit.
	private List<OutfitResponse> toResponses(List<Outfit> list, User viewer) {
		if (list.isEmpty()) {
			return List.of();
		}
		List<Long> ids = list.stream().map(Outfit::getId).toList();
		Map<Long, Long> counts = service.likeCounts(ids);
		Set<Long> liked = viewer == null ? Set.of() : service.likedAmong(ids, viewer.getId());
		return list.stream()
				.map(o -> OutfitResponse.from(o, counts.getOrDefault(o.getId(), 0L), liked.contains(o.getId()))).toList();
	}

	private OutfitResponse toResponse(Outfit outfit, User viewer) {
		return OutfitResponse.from(outfit, service.likeCount(outfit.getId()),
				viewer != null && service.isLikedBy(outfit.getId(), viewer.getId()));
	}
}
