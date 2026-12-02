/** "약 3분" — 올림, 최소 1분 */
export function formatWalkTime(seconds: number): string {
  return `약 ${Math.max(1, Math.ceil(seconds / 60))}분`;
}

/** 경로가 화면에 들어오는 영역. latitude·longitude 는 남서쪽 모서리(네이버 지도 Region 정의) */
export interface RouteRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

const MIN_SPAN = 0.0012;

/** 경로 좌표의 경계에 여백을 둔 영역. 위쪽은 안내 배너가 가리므로 더 넓게 둔다. */
export function regionForRoute(points: {latitude: number; longitude: number}[]): RouteRegion | null {
  if (points.length === 0) {
    return null;
  }
  const lats = points.map(p => p.latitude);
  const lons = points.map(p => p.longitude);
  const minLat = Math.min(...lats);
  const minLon = Math.min(...lons);
  const spanLat = Math.max(Math.max(...lats) - minLat, MIN_SPAN);
  const spanLon = Math.max(Math.max(...lons) - minLon, MIN_SPAN);
  const midLat = (minLat + Math.max(...lats)) / 2;
  const midLon = (minLon + Math.max(...lons)) / 2;
  return {
    latitude: midLat - spanLat * 0.65,
    longitude: midLon - spanLon * 0.65,
    latitudeDelta: spanLat * 1.65, // 아래 0.15, 위 0.5 여백
    longitudeDelta: spanLon * 1.3,
  };
}
