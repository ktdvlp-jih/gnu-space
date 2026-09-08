package com.gnu.space.dto;

public record DepartmentResponse(
        Long id,
        String deptName,
        Integer roomNumber,
        String description,
        String webPage
) {}
