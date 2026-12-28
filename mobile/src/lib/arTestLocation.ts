export interface LatLon {
  latitude: number;
  longitude: number;
}

/**
 * 테스트 위치 — 교육문화센터 앞 보행로(캠퍼스 보행로 데이터 위의 점, 2026-12-28 선정).
 * 캠퍼스 중심은 100m 안 건물이 1곳뿐이라 라벨이 거의 안 보였다. 보행로 위 점 중 건물 중심에서 25m 이상 떨어진 곳을
 * 100m 안 건물 수로 골랐다: 100m 8곳(교육문화센터 26m·법학관·인문2호관 59m·국제어학원·컴퓨터과학관·과학3호관·경영학관·사회과학관),
 * 200m 14곳. 보행로 위라 길안내 경로도 바로 시작된다. 같은 객체를 돌려줘 화면의 useMemo·effect 가 매번 다시 돌지 않는다.
 */
export const AR_TEST_POINT: Readonly<LatLon> = {latitude: 35.15466, longitude: 128.09935};
/** 상태 표시에 쓰는 이름 */
export const AR_TEST_POINT_NAME = '교육문화센터 앞';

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
