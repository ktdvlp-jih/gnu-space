import type {BuildingSummary, NearbyBuilding} from '../types/building';

const EARTH_RADIUS_M = 6371008.8;

/** 두 좌표 사이 대원 거리(m). 캠퍼스 규모에서 서버(PostGIS geography)와의 차이는 0.5% 미만이다. */
export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * 메모리에 있는 건물 목록으로 현재 위치 기준 주변 건물(거리 포함, 가까운 순)을 계산한다.
 * 위치가 움직일 때마다 서버를 다시 부르지 않고도 거리가 실시간으로 갱신된다(건물은 수십 개 규모).
 */
export function nearbyFromBuildings(
  buildings: BuildingSummary[] | undefined,
  pos: {latitude: number; longitude: number} | null | undefined,
  radiusMeters: number,
): NearbyBuilding[] {
  if (!buildings || !pos) {
    return [];
  }
  const out: NearbyBuilding[] = [];
  for (const b of buildings) {
    const d = haversineMeters(pos.latitude, pos.longitude, b.latitude, b.longitude);
    if (d <= radiusMeters) {
      out.push({
        id: b.id,
        name: b.name,
        latitude: b.latitude,
        longitude: b.longitude,
        college: b.college,
        distanceMeters: d,
      });
    }
  }
  return out.sort((a, b) => a.distanceMeters - b.distanceMeters);
}
