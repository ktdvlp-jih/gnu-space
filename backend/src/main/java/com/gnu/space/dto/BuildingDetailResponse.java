package com.gnu.space.dto;

import java.util.List;

public record BuildingDetailResponse(
        Long id,
        Integer legacyBuildNum,
        String name,
        Double latitude,
        Double longitude,
        String college,
        Boolean wifi,
        String imageUrl,
        String description,
        List<DepartmentResponse> departments
) {}
