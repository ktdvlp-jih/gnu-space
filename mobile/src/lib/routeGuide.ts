import {bearingDegrees} from '../hooks/useSensors';
import {signedDelta} from './arOverlay';
import {haversineMeters} from './geo';

export interface Pt {
  latitude: number;
  longitude: number;
}

export type Instruction = 'straight' | 'left' | 'right' | 'back' | 'arrived';

export interface GuideState {
  instruction: Instruction;
  /** 다음 목표 지점 방향 − 현재 방위(−180~180, 양수 = 오른쪽) */
  relativeAngle: number;
  /** 경로를 따라 남은 거리(m) — 경로까지의 거리 포함 */
  remainingMeters: number;
  /** 경로에서 벗어난 거리(m) */
  offRouteMeters: number;
}

/** 경로 위 다음 목표를 이만큼 앞에서 잡는다(굽은 길에서 화살표가 흔들리지 않게) */
export const LOOKAHEAD_METERS = 15;
/** 목적지까지 이 거리 안이면 도착 */
export const ARRIVE_METERS = 15;
/** 경로에서 이만큼 벗어나면 경로를 다시 찾는다 */
export const REROUTE_METERS = 40;
const STRAIGHT_DEG = 25;
const BACK_DEG = 150;

/** 지역 평면(m) 좌표 — 캠퍼스 규모 근사 */
function toXY(p: Pt, origin: Pt): [number, number] {
  const kx = 111320 * Math.cos((origin.latitude * Math.PI) / 180);
  return [(p.longitude - origin.longitude) * kx, (p.latitude - origin.latitude) * 110574];
}

/**
 * 현재 위치를 경로에 투영해 진행 거리를 구하고, 그보다 LOOKAHEAD 앞의 경로 위 점을 다음 목표로 삼는다.
 * 순수 함수 — 센서·네트워크에 의존하지 않는다.
 */
export function guide(points: Pt[], here: Pt, azimuth: number): GuideState | null {
  if (points.length < 2) {
    return null;
  }
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const d = haversineMeters(points[i - 1].latitude, points[i - 1].longitude, points[i].latitude, points[i].longitude);
    seg.push(d);
    total += d;
  }

  // 가장 가까운 선분 위 투영점
  let best = {dist: Infinity, along: 0};
  let acc = 0;
  for (let i = 0; i < seg.length; i++) {
    const [ax, ay] = toXY(points[i], here);
    const [bx, by] = toXY(points[i + 1], here);
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len2));
    const dist = Math.hypot(ax + t * dx, ay + t * dy);
    if (dist < best.dist) {
      best = {dist, along: acc + t * seg[i]};
    }
    acc += seg[i];
  }

  const end = points[points.length - 1];
  const toEnd = haversineMeters(here.latitude, here.longitude, end.latitude, end.longitude);
  const remaining = Math.max(0, total - best.along) + best.dist;
  if (toEnd <= ARRIVE_METERS) {
    return {instruction: 'arrived', relativeAngle: 0, remainingMeters: toEnd, offRouteMeters: best.dist};
  }

  // 진행 거리 + LOOKAHEAD 지점
  const goal = Math.min(total, best.along + LOOKAHEAD_METERS);
  let target = end;
  acc = 0;
  for (let i = 0; i < seg.length; i++) {
    if (acc + seg[i] >= goal) {
      const t = seg[i] === 0 ? 0 : (goal - acc) / seg[i];
      target = {
        latitude: points[i].latitude + t * (points[i + 1].latitude - points[i].latitude),
        longitude: points[i].longitude + t * (points[i + 1].longitude - points[i].longitude),
      };
      break;
    }
    acc += seg[i];
  }

  const rel = signedDelta(bearingDegrees(here.latitude, here.longitude, target.latitude, target.longitude), azimuth);
  const abs = Math.abs(rel);
  const instruction: Instruction = abs <= STRAIGHT_DEG ? 'straight' : abs >= BACK_DEG ? 'back' : rel > 0 ? 'right' : 'left';
  return {instruction, relativeAngle: rel, remainingMeters: remaining, offRouteMeters: best.dist};
}

export const INSTRUCTION_TEXT: Record<Instruction, string> = {
  straight: '직진',
  left: '왼쪽으로',
  right: '오른쪽으로',
  back: '뒤로 돌아서',
  arrived: '도착',
};
