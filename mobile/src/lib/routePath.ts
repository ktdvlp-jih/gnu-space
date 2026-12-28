/**
 * AR 화면 바닥에 그릴 경로 선 — 경로 위 진행 지점부터 앞쪽 일정 거리의 길을 카메라 화면 좌표로 옮긴다. 순수 함수.
 *
 * 핀홀 카메라 근사: 카메라 높이 CAMERA_HEIGHT_M, 위아래 기울기 pitch(위를 보면 +), 가로 시야각 fovDeg,
 * 화면 중심 = 광축. 위치는 GPS(수 m 오차)·방위는 나침반/AR 이라 선이 실제 길에서 조금 옆으로 보일 수 있다.
 */
import {projectOnRoute, pointAt, REJOIN_METERS, routeMetrics, type Pt} from './routeGuide';

/** 휴대폰을 든 눈높이 근사(m) */
export const CAMERA_HEIGHT_M = 1.4;
/** 앞쪽으로 그릴 경로 길이(m) */
export const PATH_AHEAD_M = 60;
/** 경로 선을 나누는 간격(m) */
const STEP_M = 2;
/** 카메라 앞 이 거리(m)보다 가까운 점은 그리지 않는다(발밑은 화면 밖) */
const NEAR_CLIP_M = 1.5;

export interface PathProjectionInput {
  points: Pt[];
  here: Pt;
  /** 카메라 방위(진북 0~360) */
  azimuth: number;
  /** 화면 가로 시야각(도) */
  fovDeg: number;
  viewport: {width: number; height: number};
  /** 카메라 위아래 기울기(도, 위를 보면 +). 모르면 0(세워 듦) */
  pitchDeg?: number;
}

/**
 * 화면 좌표 선들(카메라 뒤로 넘어가는 곳에서 끊긴다). 경로에서 REJOIN_METERS 안이면 GPS 오차로 보고
 * 길 위 투영점에서 시작한다(선이 발밑에서 출발). 그보다 멀면 실제 위치에서 본 길을 그린다.
 */
export function projectRoutePath(o: PathProjectionInput): {x: number; y: number}[][] {
  if (o.points.length < 2) {
    return [];
  }
  const m = routeMetrics(o.points);
  const {along, dist} = projectOnRoute(m, o.here);
  const eye = dist <= REJOIN_METERS ? pointAt(m, along) : o.here;
  const W = o.viewport.width;
  const H = o.viewport.height;
  const half = (Math.max(5, Math.min(160, o.fovDeg)) / 2) * (Math.PI / 180);
  const f = W / 2 / Math.tan(half);
  const az = (o.azimuth * Math.PI) / 180;
  const p = ((o.pitchDeg ?? 0) * Math.PI) / 180;
  const kx = 111320 * Math.cos((eye.latitude * Math.PI) / 180);
  const lines: {x: number; y: number}[][] = [];
  let cur: {x: number; y: number}[] = [];
  const stop = Math.min(m.total, along + PATH_AHEAD_M);
  for (let s = along; s <= stop + 1e-6; s += STEP_M) {
    const q = pointAt(m, Math.min(s, stop));
    const e = (q.longitude - eye.longitude) * kx;
    const n = (q.latitude - eye.latitude) * 110574;
    // 수평 좌표: 앞(카메라 방위), 오른쪽
    const fwd = n * Math.cos(az) + e * Math.sin(az);
    const right = e * Math.cos(az) - n * Math.sin(az);
    // 기울어진 카메라 좌표(위를 보면 광축이 올라간다)
    const zc = -CAMERA_HEIGHT_M * Math.sin(p) + fwd * Math.cos(p);
    const yc = -CAMERA_HEIGHT_M * Math.cos(p) - fwd * Math.sin(p);
    if (fwd < NEAR_CLIP_M || zc < 0.5) {
      if (cur.length >= 2) {
        lines.push(cur);
      }
      cur = [];
      continue;
    }
    cur.push({x: W / 2 + (f * right) / zc, y: H / 2 - (f * yc) / zc});
  }
  if (cur.length >= 2) {
    lines.push(cur);
  }
  return lines;
}
