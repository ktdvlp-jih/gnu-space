import {haversineMeters} from './geo';

/** 가좌캠퍼스 중심 */
export const CAMPUS_POINT = {latitude: 35.1532, longitude: 128.0986};
/**
 * 이 거리 안이면 "캠퍼스 근처". 길찾기 보행로 데이터가 중심에서 약 1km 까지라 여유를 뒀다.
 * 길찾기 자체의 가능 여부는 서버가 정한다(가장 가까운 보행로에서 300m 이내).
 */
export const CAMPUS_NEAR_METERS = 1500;

/** 캠퍼스에서 멀리 있으면 거리(m), 가깝거나 위치를 모르면 null */
export function awayFromCampus(p: {latitude: number; longitude: number} | null | undefined): number | null {
  if (!p) {
    return null;
  }
  const d = haversineMeters(p.latitude, p.longitude, CAMPUS_POINT.latitude, CAMPUS_POINT.longitude);
  return d > CAMPUS_NEAR_METERS ? d : null;
}

/** "약 286km" / "약 2.3km" */
export function awayText(meters: number): string {
  const km = meters / 1000;
  return `약 ${km >= 10 ? Math.round(km) : km.toFixed(1)}km`;
}
