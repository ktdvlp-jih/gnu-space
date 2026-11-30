import {useQuery} from '@tanstack/react-query';
import {
  fetchBuilding,
  fetchBuildings,
  fetchContainingBuildings,
  fetchFloorInfo,
  fetchFloorMaps,
  fetchFloorPlans,
  fetchNearbyBuildings,
  searchBuildings,
} from '../api/buildings';

export function useBuildings() {
  return useQuery({queryKey: ['buildings'], queryFn: fetchBuildings});
}

export function useBuildingSearch(query: string) {
  return useQuery({
    queryKey: ['buildings', 'search', query],
    queryFn: () => searchBuildings(query),
    enabled: query.length > 0,
  });
}

export function useBuilding(id: number) {
  return useQuery({
    queryKey: ['buildings', id],
    queryFn: () => fetchBuilding(id),
    enabled: id > 0,
  });
}

export function useNearbyBuildings(
  lat: number | undefined,
  lon: number | undefined,
  radius = 200,
) {
  return useQuery({
    queryKey: ['buildings', 'nearby', lat, lon, radius],
    queryFn: () => fetchNearbyBuildings(lat!, lon!, radius),
    enabled: lat != null && lon != null,
  });
}

/**
 * 좌표를 외곽에 포함하는 건물. 좌표를 소수 4자리(약 11m)로 반올림해 질의 키를 안정시킨다
 * (GPS 가 계속 흔들려도 요청이 폭주하지 않게). 서버가 구버전이라 엔드포인트가 없으면
 * 조용히 실패하고 값이 없는 것으로 취급한다(UI 는 표시만 생략).
 */
export function useContainingBuilding(
  lat: number | undefined,
  lon: number | undefined,
) {
  const rLat = lat == null ? undefined : Math.round(lat * 1e4) / 1e4;
  const rLon = lon == null ? undefined : Math.round(lon * 1e4) / 1e4;
  return useQuery({
    queryKey: ['buildings', 'containing', rLat, rLon],
    queryFn: () => fetchContainingBuildings(rLat!, rLon!),
    enabled: rLat != null && rLon != null,
    retry: false,
    staleTime: 10000,
  });
}

export function useFloorMaps(buildingId: number) {
  return useQuery({
    queryKey: ['buildings', buildingId, 'floors'],
    queryFn: () => fetchFloorMaps(buildingId),
    enabled: buildingId > 0,
  });
}

/** 층별 도식. 서버가 구버전이라 엔드포인트가 없으면 조용히 실패하고 빈 상태로 취급한다. */
export function useFloorPlans(buildingId: number) {
  return useQuery({
    queryKey: ['buildings', buildingId, 'floor-plans'],
    queryFn: () => fetchFloorPlans(buildingId),
    retry: false,
  });
}

/** 층별 안내(층마다 어떤 시설인지). 서버가 구버전이라 엔드포인트가 없으면 조용히 실패하고 섹션을 숨긴다. */
export function useFloorInfo(buildingId: number) {
  return useQuery({
    queryKey: ['buildings', buildingId, 'floor-info'],
    queryFn: () => fetchFloorInfo(buildingId),
    retry: false,
  });
}
