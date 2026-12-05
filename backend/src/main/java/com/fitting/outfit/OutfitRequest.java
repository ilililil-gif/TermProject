package com.fitting.outfit;

import java.util.List;

public record OutfitRequest(String title, List<OutfitItemRequest> items) {
}
