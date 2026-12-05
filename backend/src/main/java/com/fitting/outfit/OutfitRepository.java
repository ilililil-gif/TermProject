package com.fitting.outfit;

import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OutfitRepository extends JpaRepository<Outfit, Long> {

	List<Outfit> findByOwnerIdOrderByIdDesc(Long ownerId);

	List<Outfit> findByStatus(OutfitStatus status, Pageable pageable);
}
