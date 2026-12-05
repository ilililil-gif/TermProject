package com.fitting.outfit;

import java.util.List;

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

import com.fitting.common.CurrentUser;
import com.fitting.common.ValidationException;
import com.fitting.user.User;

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
	public List<OutfitResponse> mine() {
		User actor = currentUser.require();
		return service.listMine(actor).stream().map(o -> toResponse(o, actor)).toList();
	}

	@GetMapping("/public")
	public List<OutfitResponse> publicFeed(@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "latest") String sort) {
		if (!sort.equals("latest") && !sort.equals("popular")) {
			throw new ValidationException("정렬은 latest 또는 popular 만 쓸 수 있습니다.");
		}
		User actor = currentUser.findOrNull();
		return service.listPublic(page, sort.equals("popular")).stream().map(o -> toResponse(o, actor)).toList();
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

	@PostMapping("/{id}/hide")
	public OutfitResponse hide(@PathVariable Long id) {
		User actor = currentUser.require();
		return toResponse(service.hide(actor, id), actor);
	}

	@PostMapping("/{id}/like")
	@ResponseStatus(HttpStatus.CREATED)
	public OutfitResponse like(@PathVariable Long id) {
		User actor = currentUser.require();
		service.like(actor, id);
		return toResponse(service.getVisible(actor, id), actor);
	}

	@PostMapping("/{id}/copy")
	@ResponseStatus(HttpStatus.CREATED)
	public OutfitResponse copy(@PathVariable Long id) {
		User actor = currentUser.require();
		return toResponse(service.copy(actor, id), actor);
	}

	// One count query and one exists query per outfit: fine for pages of 20.
	private OutfitResponse toResponse(Outfit outfit, User viewer) {
		return OutfitResponse.from(outfit, service.likeCount(outfit.getId()),
				viewer != null && service.isLikedBy(outfit.getId(), viewer.getId()));
	}
}
