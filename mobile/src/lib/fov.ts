import {
  CAMERA_FOV_DEG,
  FOV_ADJUST_MAX,
  FOV_MAX,
  FOV_MIN,
  PANORAMA_DEFAULT_FOV,
  PANORAMA_FOV_LONG_EDGE_BASIS,
} from '../config/ar';

const RAD = Math.PI / 180;

export interface Viewport {
  width: number;
  height: number;
}

export type FovSource = 'panorama' | 'camera-default' | 'camera-measured';

/**
 * 네이버 거리뷰 pov.fov → 화면 가로 시야각(도).
 *
 * 렌더러는 초점거리를 화면의 **긴 변** 기준으로 잡는다(`f = longEdge / (2·tan(fov/2))`).
 * 그래서 세로 화면에서는 가로 반각이 `tan(h/2) = tan(fov/2) · width / max(width, height)` 이다.
 * `longEdgeBasis=false` 면 fov 를 가로 시야각으로 그대로 쓴다.
 * 비정상 fov(NaN·0 이하·179 이상)는 거리뷰 초기값(PANORAMA_DEFAULT_FOV)으로 보고 같은 환산을 한다.
 * 거리뷰 페이지의 `hHalf`(lib/panorama.ts)가 같은 계산을 한다 — 바꾸면 둘 다 바꾼다(테스트로 대조).
 */
export function panoramaHorizontalFov(
  fov: number,
  viewport: Viewport,
  longEdgeBasis: boolean = PANORAMA_FOV_LONG_EDGE_BASIS,
): number {
  if (!Number.isFinite(fov) || fov <= 0 || fov >= 179) {
    fov = PANORAMA_DEFAULT_FOV;
  }
  const {width, height} = viewport;
  if (!longEdgeBasis || width <= 0 || height <= 0) {
    return fov;
  }
  const ratio = width / Math.max(width, height);
  return (2 * Math.atan(Math.tan((fov * RAD) / 2) * ratio)) / RAD;
}

export interface CameraFov {
  deg: number;
  source: FovSource;
}

/**
 * AR 현장(카메라) 가로 시야각. 지금은 기기 FOV 를 조회하는 경로가 없어 항상 기본값(60°)이다.
 * 네이티브 AR 세션(ARKit/ARCore)의 투영 정보를 받게 되면 `measuredDeg` 로 넘겨 이 함수만 확장한다.
 * 비정상 값(범위 밖·NaN)은 기본값으로 돌린다.
 */
export function resolveCameraFov(measuredDeg?: number | null): CameraFov {
  if (
    typeof measuredDeg === 'number' &&
    Number.isFinite(measuredDeg) &&
    measuredDeg >= 25 &&
    measuredDeg <= 100
  ) {
    return {deg: measuredDeg, source: 'camera-measured'};
  }
  return {deg: CAMERA_FOV_DEG, source: 'camera-default'};
}

/** 자동 FOV 에 수동 보정(도)을 더한다. 보정은 ±FOV_ADJUST_MAX, 결과는 FOV_MIN~FOV_MAX 로 제한한다. */
export function applyFovAdjust(autoDeg: number, adjustDeg: number): number {
  const adj = Math.min(FOV_ADJUST_MAX, Math.max(-FOV_ADJUST_MAX, adjustDeg));
  return Math.min(FOV_MAX, Math.max(FOV_MIN, autoDeg + adj));
}
