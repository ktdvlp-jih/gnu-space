package com.gnu.space.controller;

import com.gnu.space.dto.BuildingDetailResponse;
import com.gnu.space.dto.BuildingSummaryResponse;
import com.gnu.space.dto.FloorMapResponse;
import com.gnu.space.dto.NearbyBuildingResponse;
import com.gnu.space.service.BuildingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/buildings")
@RequiredArgsConstructor
@Tag(name = "Building", description = "Campus building API")
public class BuildingController {

    private final BuildingService buildingService;

    @GetMapping
    @Operation(summary = "List buildings")
    public List<BuildingSummaryResponse> list() {
        return buildingService.findAll();
    }

    @GetMapping("/search")
    @Operation(summary = "Search buildings by name or alias")
    public List<BuildingSummaryResponse> search(@RequestParam("q") String query) {
        return buildingService.search(query);
    }

    @GetMapping("/nearby")
    @Operation(summary = "Nearby buildings (PostGIS)")
    public List<NearbyBuildingResponse> nearby(
            @RequestParam double lat,
            @RequestParam double lon,
            @RequestParam(defaultValue = "200") double radius
    ) {
        return buildingService.findNearby(lat, lon, radius);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Building detail")
    public BuildingDetailResponse detail(@PathVariable Long id) {
        return buildingService.findById(id);
    }

    @GetMapping("/{id}/floors")
    @Operation(summary = "Floor maps")
    public List<FloorMapResponse> floors(@PathVariable Long id) {
        return buildingService.findFloors(id);
    }
}
