import {useQuery} from '@tanstack/react-query';
import {fetchRoute} from '../api/routes';
import type {WalkingRoute} from '../types/route';

/**
 * 목적지까지의 보행 경로. 출발 좌표를 소수 4자리(약 11m)로 반올림해 GPS 흔들림마다
 * 다시 요청하지 않는다. 같은 목적지를 다시 계산하는 동안에는 이전 경로를 유지한다.
 */
export function useRoute(
  from: {latitude: number; longitude: number},
  toBuildingId: number | null,
) {
  const lat = Math.round(from.latitude * 1e4) / 1e4;
  const lon = Math.round(from.longitude * 1e4) / 1e4;
  return useQuery<WalkingRoute>({
    queryKey: ['route', toBuildingId, lat, lon],
    queryFn: () => fetchRoute(lat, lon, toBuildingId!),
    enabled: toBuildingId !== null,
    retry: false,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === toBuildingId ? previous : undefined,
  });
}
