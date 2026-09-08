package com.gnu.space.mapper;

import com.gnu.space.domain.Building;
import com.gnu.space.domain.Department;
import com.gnu.space.domain.FloorMap;
import com.gnu.space.dto.BuildingDetailResponse;
import com.gnu.space.dto.BuildingSummaryResponse;
import com.gnu.space.dto.DepartmentResponse;
import com.gnu.space.dto.FloorMapResponse;
import com.gnu.space.dto.NearbyBuildingResponse;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.Named;

import java.util.List;

@Mapper(componentModel = "spring")
public interface BuildingMapper {

    @Mapping(target = "latitude", source = "location", qualifiedByName = "lat")
    @Mapping(target = "longitude", source = "location", qualifiedByName = "lon")
    BuildingSummaryResponse toSummary(Building building);

    List<BuildingSummaryResponse> toSummaryList(List<Building> buildings);

    @Mapping(target = "latitude", source = "location", qualifiedByName = "lat")
    @Mapping(target = "longitude", source = "location", qualifiedByName = "lon")
    @Mapping(target = "departments", source = "departments")
    BuildingDetailResponse toDetail(Building building);

    DepartmentResponse toDepartment(Department department);

    List<DepartmentResponse> toDepartmentList(List<Department> departments);

    FloorMapResponse toFloorMap(FloorMap floorMap);

    List<FloorMapResponse> toFloorMapList(List<FloorMap> floorMaps);

    @Mapping(target = "latitude", source = "building.location", qualifiedByName = "lat")
    @Mapping(target = "longitude", source = "building.location", qualifiedByName = "lon")
    @Mapping(target = "id", source = "building.id")
    @Mapping(target = "name", source = "building.name")
    @Mapping(target = "college", source = "building.college")
    @Mapping(target = "distanceMeters", source = "distanceMeters")
    NearbyBuildingResponse toNearby(Building building, double distanceMeters);

    @Named("lat")
    default Double latitude(org.locationtech.jts.geom.Point location) {
        return location == null ? null : location.getY();
    }

    @Named("lon")
    default Double longitude(org.locationtech.jts.geom.Point location) {
        return location == null ? null : location.getX();
    }
}
