/**
 * AR 라벨 시야각·거리 설정.
 * FOV 값은 추정 기본값이다 — 실제 화면에서 알려진 건물에 라벨이 붙는지 보며 보정한다(docs 참고).
 */
/** AR 현장(카메라) 가로 시야각 기본값(도). 세로 모드 기준. 기기 FOV 를 조회하지 못할 때 쓴다(lib/fov.ts resolveCameraFov). */
export const CAMERA_FOV_DEG = 60;
/**
 * 네이버 거리뷰 fov 의 기준 변. true 면 fov 를 **화면의 긴 변** 기준으로 보고 가로 시야각으로 환산한다.
 * 근거: 파노라마 스크립트(maps-panorama.js)가 초점거리를 `longEdge / (2·tan(fov/2))` 로 계산한다
 * (공식 문서에는 기준 변 언급이 없다 — 실기기 미검증). 라벨이 어긋나면 false(fov 를 가로 그대로 사용)로 비교한다.
 */
export const PANORAMA_FOV_LONG_EDGE_BASIS = true;
/** FOV 수동 보정: 자동값에 더하는 각도(도)의 한 번 크기·최대 범위 */
export const FOV_ADJUST_STEP = 5;
export const FOV_ADJUST_MAX = 30;
/**
 * 보정 후 최종 가로 시야각 한계(도). 하한이 낮은 이유: 거리뷰를 최대로 확대(fov 20)하면 세로 화면의
 * 가로 시야각은 약 9~11° 까지 좁아진다 — 여기서 30° 로 막으면 확대 중 라벨이 실제보다 가운데로 몰린다.
 */
export const FOV_MIN = 5;
export const FOV_MAX = 120;
/** 거리뷰 fov 메시지가 오기 전 기본값(buildPanoramaHtml 의 초기 fov 와 같다) */
export const PANORAMA_DEFAULT_FOV = 100;
/** 화면에 동시에 표시할 최대 라벨 수 */
export const MAX_LABELS = 8;
/** 거리 상한 선택지(m) */
export const DISTANCE_OPTIONS = [50, 100, 200] as const;
export const DEFAULT_MAX_DISTANCE = 100;
/**
 * AR 현장 라벨 갱신 주기(ms). 라벨 위치는 이 주기마다 한 번만 다시 정하고(그동안의 방위 평균 사용),
 * 라벨은 그 사이 새 위치로 일정한 속도로 미끄러진다(AR_LABEL_ANIM_MS) — 센서 값마다 움직이지 않아 글자가 떨리지 않는다.
 * 0.5초(느림) → 0.2초 → 0.1초(2026-12-28, 실기기에서 더 실시간으로). 나침반 폴백은 50ms 마다 값을 주므로(SENSOR_POLL_MS)
 * 한 주기에 2개 이상을 평균한다. 네이티브 AR 포즈는 화면 프레임마다 온다.
 */
export const AR_LABEL_UPDATE_MS = 100;
/**
 * 라벨이 새 위치로 미끄러지는 시간(ms). 주기보다 조금 길게 두어 다음 목표가 항상 움직이는 도중에 도착하게 한다 —
 * 타이머가 몇 ms 늦어도 주기마다 멈칫하지 않고 폰을 돌리는 동안 계속 이어진다. 멈추면 이 시간 안에 제자리에 선다.
 */
export const AR_LABEL_ANIM_MS = Math.round(AR_LABEL_UPDATE_MS * 1.2);
/**
 * AR 현장 테스트 위치(개발 빌드 전용). 켜면 GPS 대신 테스트 위치(lib/arTestLocation.ts, 교육문화센터 앞)를 현재 위치로 쓴다 — 카메라·나침반은 실제 그대로라
 * 캠퍼스에 가지 않고도 폰을 돌려 라벨 움직임을 확인할 수 있다(라벨이 실제 건물과 맞는지는 확인할 수 없다).
 * 출시 빌드(__DEV__ false)에서는 버튼이 나타나지 않고 항상 GPS 를 쓴다.
 */
export const AR_TEST_LOCATION_ENABLED: boolean = __DEV__;
/**
 * 시야각(FOV) 보정 컨트롤(+/−) 표시 여부 — 개발 빌드 전용 보정 도구.
 * 라벨 시야각은 추정값이라(거리뷰 fov 기준 변 가설·카메라 60° 기본값) 실기기에서 라벨이 건물과 어긋날 때 맞춰 보는 용도다.
 * 일반 사용자에게는 불필요해 출시 빌드에서는 숨기고 자동값(보정 0)을 쓴다(2026-12-28 사용자 판단).
 */
export const AR_FOV_CONTROL_ENABLED: boolean = __DEV__;
