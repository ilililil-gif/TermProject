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
		return service.listMine(actor).stream().map(this::toResponse).toList();
	}

	@GetMapping("/public")
	public List<OutfitResponse> publicFeed(@RequestParam(defaultValue = "0") int page) {
		currentUser.require();
		return service.listPublic(page).stream().map(this::toResponse).toList();
	}

	@GetMapping("/{id}")
	public OutfitResponse get(@PathVariable Long id) {
		return toResponse(service.getVisible(currentUser.require(), id));
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public OutfitResponse create(@RequestBody OutfitRequest request) {
		return toResponse(service.create(currentUser.require(), request));
	}

	@PutMapping("/{id}")
	public OutfitResponse update(@PathVariable Long id, @RequestBody OutfitRequest request) {
		return toResponse(service.update(currentUser.require(), id, request));
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		service.delete(currentUser.require(), id);
	}

	@PostMapping("/{id}/publish")
	public OutfitResponse publish(@PathVariable Long id) {
		return toResponse(service.publish(currentUser.require(), id));
	}

	@PostMapping("/{id}/hide")
	public OutfitResponse hide(@PathVariable Long id) {
		return toResponse(service.hide(currentUser.require(), id));
	}

	// Task 5 replaces the zero like count with the real one.
	private OutfitResponse toResponse(Outfit outfit) {
		return OutfitResponse.from(outfit, 0, false);
	}
}
