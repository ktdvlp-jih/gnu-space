package com.gnu.space.repository;

import com.gnu.space.domain.Building;
import com.querydsl.core.BooleanBuilder;
import com.querydsl.jpa.impl.JPAQueryFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.util.List;

import static com.gnu.space.domain.QBuilding.building;
import static com.gnu.space.domain.QBuildingAlias.buildingAlias;

@Repository
@RequiredArgsConstructor
public class BuildingQueryRepository {

    private final JPAQueryFactory queryFactory;

    public List<Building> searchByNameOrAlias(String query) {
        BooleanBuilder where = new BooleanBuilder();
        if (query != null && !query.isBlank()) {
            String pattern = "%" + query.trim().toLowerCase() + "%";
            where.and(
                    building.name.lower().like(pattern)
                            .or(buildingAlias.aliasName.lower().like(pattern))
            );
        }

        return queryFactory
                .selectFrom(building)
                .distinct()
                .leftJoin(building.aliases, buildingAlias).fetchJoin()
                .where(where)
                .orderBy(building.name.asc())
                .fetch();
    }
}
