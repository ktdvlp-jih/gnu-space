package com.gnu.space.service;

import com.gnu.space.domain.Building;
import com.gnu.space.dto.BuildingDetailResponse;
import com.gnu.space.dto.BuildingSummaryResponse;
import com.gnu.space.dto.FloorMapResponse;
import com.gnu.space.dto.NearbyBuildingResponse;
import com.gnu.space.mapper.BuildingMapper;
import com.gnu.space.repository.BuildingQueryRepository;
import com.gnu.space.repository.BuildingRepository;
import com.gnu.space.repository.FloorMapRepository;
import lombok.RequiredArgsConstructor;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.Point;
import org.locationtech.jts.geom.PrecisionModel;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BuildingService {

    private static final GeometryFactory GEOMETRY_FACTORY = new GeometryFactory(new PrecisionModel(), 4326);

    private final BuildingRepository buildingRepository;
    private final BuildingQueryRepository buildingQueryRepository;
    private final FloorMapRepository floorMapRepository;
    private final BuildingMapper buildingMapper;

    public List<BuildingSummaryResponse> findAll() {
        return buildingMapper.toSummaryList(buildingRepository.findAll());
    }

    public List<BuildingSummaryResponse> search(String query) {
        if (query == null || query.isBlank()) {
            return findAll();
        }
        return buildingMapper.toSummaryList(buildingQueryRepository.searchByNameOrAlias(query));
    }

    public BuildingDetailResponse findById(Long id) {
        Building building = buildingRepository.findDetailById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Building not found"));
        return buildingMapper.toDetail(building);
    }

    public List<NearbyBuildingResponse> findNearby(double lat, double lon, double radiusMeters) {
        Point userPoint = GEOMETRY_FACTORY.createPoint(new Coordinate(lon, lat));
        return buildingRepository.findNearby(lat, lon, radiusMeters).stream()
                .map(b -> buildingMapper.toNearby(b, distanceMeters(b.getLocation(), userPoint)))
                .toList();
    }

    public List<FloorMapResponse> findFloors(Long buildingId) {
        if (!buildingRepository.existsById(buildingId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Building not found");
        }
        return buildingMapper.toFloorMapList(
                floorMapRepository.findByBuildingIdOrderByFloorAsc(buildingId)
        );
    }

    private double distanceMeters(Point a, Point b) {
        // Haversine approximation (same purpose as PostGIS ST_Distance)
        double lat1 = Math.toRadians(a.getY());
        double lat2 = Math.toRadians(b.getY());
        double dLat = lat2 - lat1;
        double dLon = Math.toRadians(b.getX() - a.getX());
        double h = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 6371000.0 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    }
}
