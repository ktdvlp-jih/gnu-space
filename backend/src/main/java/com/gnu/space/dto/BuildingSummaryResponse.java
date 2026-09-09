package com.gnu.space.dto;

public record BuildingSummaryResponse(
        Long id,
        Integer legacyBuildNum,
        String name,
        Double latitude,
        Double longitude,
        String college,
        Boolean wifi,
        String imageUrl
) {}
