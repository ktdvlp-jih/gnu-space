import {useQuery} from '@tanstack/react-query';
import {
  fetchBuilding,
  fetchBuildings,
  fetchFloorMaps,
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

export function useFloorMaps(buildingId: number) {
  return useQuery({
    queryKey: ['buildings', buildingId, 'floors'],
    queryFn: () => fetchFloorMaps(buildingId),
    enabled: buildingId > 0,
  });
}
