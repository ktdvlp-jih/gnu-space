/**
 * AR 라벨 시야각·거리 설정.
 * FOV 값은 추정 기본값이다 — 실제 화면에서 알려진 건물에 라벨이 붙는지 보며 보정한다(docs 참고).
 */
/** AR 현장(카메라) 가로 시야각(도). 세로 모드 기본 추정값. 네이티브 투영 정보를 얻으면 대체한다. */
export const CAMERA_FOV_DEG = 60;
/** 거리뷰 시점의 fov(도)를 가로 시야각으로 환산하는 계수. 네이버 fov 정의 확인 전까지 1(그대로). */
export const PANORAMA_FOV_SCALE = 1;
/** 거리뷰 fov 메시지가 오기 전 기본값(buildPanoramaHtml 의 초기 fov 와 같다) */
export const PANORAMA_DEFAULT_FOV = 100;
/** 화면에 동시에 표시할 최대 라벨 수 */
export const MAX_LABELS = 8;
/** 거리 상한 선택지(m) */
export const DISTANCE_OPTIONS = [50, 100, 200] as const;
export const DEFAULT_MAX_DISTANCE = 100;
