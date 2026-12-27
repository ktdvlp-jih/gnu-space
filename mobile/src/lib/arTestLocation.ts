import {CAMPUS_POINT} from './campus';

export interface LatLon {
  latitude: number;
  longitude: number;
}

/** 테스트 위치 — 캠퍼스 중심. 같은 객체를 돌려줘 화면의 useMemo·effect 가 매번 다시 돌지 않는다. */
export const AR_TEST_POINT: Readonly<LatLon> = CAMPUS_POINT;

/**
 * AR 현장이 쓸 현재 위치. 테스트 위치는 기능이 켜진 빌드(enabled)에서 사용자가 켰을 때(testOn)만 쓴다.
 * 출시 빌드에서는 testOn 이 어떻게 남아 있어도 항상 GPS 위치다.
 */
export function resolveArLocation(
  gps: LatLon | null,
  testOn: boolean,
  enabled: boolean,
): {location: LatLon | null; isTest: boolean} {
  if (enabled && testOn) {
    return {location: AR_TEST_POINT, isTest: true};
  }
  return {location: gps, isTest: false};
}
