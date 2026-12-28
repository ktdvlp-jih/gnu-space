/**
 * AR 현장 라벨 움직임 — 라벨 위치를 센서 값마다 바꾸지 않고 일정 주기(AR_LABEL_UPDATE_MS)로만 다시 정하고,
 * 그 사이는 화면이 부드럽게 이어 준다(ArOverlay animateMs). 여기는 센서·React 와 무관한 순수 계산만 둔다.
 */
import {bearingDegrees} from '../hooks/useSensors';
import {projectX, signedDelta, type OverlayMarker} from './arOverlay';

/**
 * 방위각 평균기 — 한 주기 동안 들어온 방위를 원형 평균한다(359° 와 1° 의 평균은 0°).
 * 주기 끝의 순간값 대신 평균을 쓰면 나침반이 떨려도 라벨이 주기마다 튀지 않는다.
 */
export function createAngleAverager() {
  let sx = 0;
  let sy = 0;
  let n = 0;
  return {
    add(deg: number) {
      if (!Number.isFinite(deg)) {
        return;
      }
      const r = (deg * Math.PI) / 180;
      sx += Math.cos(r);
      sy += Math.sin(r);
      n += 1;
    },
    /** 모인 값의 평균(0~360)을 돌려주고 비운다. 값이 없거나 서로 상쇄되면 null. */
    take(): number | null {
      const len = Math.hypot(sx, sy);
      const has = n > 0 && len > 1e-6 * n;
      const mean = has ? ((((Math.atan2(sy, sx) * 180) / Math.PI) % 360) + 360) % 360 : null;
      sx = 0;
      sy = 0;
      n = 0;
      return mean;
    },
  };
}

/** 화면에 그리는 라벨 — 시야에서 빠지는 라벨은 한 주기 동안 사라지는 중(exiting)으로 남는다 */
export interface DisplayMarker extends OverlayMarker {
  exiting: boolean;
}

/**
 * 이번 주기의 라벨 목록에, 직전 주기에 보이다가 빠진 라벨을 '사라지는 중'(투명도 0 목표)으로 덧붙인다.
 * 사라지는 라벨은 exitPos 가 준 위치(보통 시야 밖 방향)로 미끄러지며 흐려지고, 다음 주기에 목록에서 빠진다.
 * 이미 사라지는 중이던 라벨은 다시 덧붙이지 않는다.
 */
export function withExiting(
  prev: readonly DisplayMarker[],
  next: readonly OverlayMarker[],
  exitPos: (m: OverlayMarker) => number,
): DisplayMarker[] {
  const ids = new Set(next.map(m => m.id));
  const out: DisplayMarker[] = next.map(m => ({...m, exiting: false}));
  for (const p of prev) {
    if (!p.exiting && !ids.has(p.id)) {
      out.push({...p, x: exitPos(p), opacity: 0, exiting: true});
    }
  }
  return out;
}

/** 사라지는 라벨의 목표 x: 지금 방위에서 그 건물이 있을 화면 위치(시야 밖이면 화면 밖 쪽). 위치를 모르면 그대로. */
export function exitX(
  m: OverlayMarker,
  position: {latitude: number; longitude: number} | null | undefined,
  azimuth: number,
  fovDeg: number,
  width: number,
): number {
  if (!position) {
    return m.x;
  }
  const delta = signedDelta(bearingDegrees(position.latitude, position.longitude, m.latitude, m.longitude), azimuth);
  return projectX(delta, fovDeg, width);
}

/** 목표가 이 거리(px)보다 적게 바뀌면 위치는 움직이지 않는다 — 미세한 떨림 제거 */
export const LABEL_DEADBAND_PX = 3;

/** 라벨 위치를 새 목표로 옮길지: 가로·세로 중 하나라도 데드밴드 이상 바뀌었을 때만 */
export function shouldMove(from: {x: number; y: number}, to: {x: number; y: number}, deadband = LABEL_DEADBAND_PX): boolean {
  return Math.abs(to.x - from.x) >= deadband || Math.abs(to.y - from.y) >= deadband;
}
