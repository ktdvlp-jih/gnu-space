package com.gnu.space.repository;

import com.gnu.space.domain.Building;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface BuildingRepository extends JpaRepository<Building, Long> {

    @Query("""
            SELECT DISTINCT b FROM Building b
            LEFT JOIN FETCH b.departments
            LEFT JOIN FETCH b.aliases
            WHERE b.id = :id
            """)
    Optional<Building> findDetailById(@Param("id") Long id);

    @Query(value = """
            SELECT b.* FROM building b
            WHERE ST_DWithin(
                b.location,
                ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography,
                :radiusMeters
            )
            ORDER BY ST_Distance(
                b.location,
                ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography
            )
            """, nativeQuery = true)
    List<Building> findNearby(@Param("lat") double lat, @Param("lon") double lon, @Param("radiusMeters") double radiusMeters);
}
