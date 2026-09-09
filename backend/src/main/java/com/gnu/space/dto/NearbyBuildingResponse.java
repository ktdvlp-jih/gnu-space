package com.gnu.space.dto;

public record NearbyBuildingResponse(
        Long id,
        String name,
        Double latitude,
        Double longitude,
        String college,
        Double distanceMeters
) {}
