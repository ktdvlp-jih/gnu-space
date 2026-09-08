package com.gnu.space.repository;

import com.gnu.space.domain.FloorMap;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FloorMapRepository extends JpaRepository<FloorMap, Long> {

    List<FloorMap> findByBuildingIdOrderByFloorAsc(Long buildingId);
}
