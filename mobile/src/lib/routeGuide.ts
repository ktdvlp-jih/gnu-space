import {bearingDegrees} from '../hooks/useSensors';
import {signedDelta} from './arOverlay';
import {haversineMeters} from './geo';

export interface Pt {
  latitude: number;
  longitude: number;
}

export type Instruction = 'straight' | 'left' | 'right' | 'back' | 'arrived';
export type TurnDirection = 'left' | 'right' | 'uturn';

export interface Turn {
  /** 경로 시작부터 꺾이는 지점까지의 거리(m) */
  along: number;
  direction: TurnDirection;
  /** 꺾이는 각도(−180~180, 양수 = 오른쪽) */
  angle: number;
}

export interface GuideState {
  instruction: Instruction;
  /** 지금 따라갈 길 방향 − 현재 방위(−180~180, 양수 = 오른쪽). 화살표가 이 각도를 가리킨다 */
  relativeAngle: number;
  /** 지금 따라갈 길 방향(진북 기준 0~360) — 길 위에서만 정한다(모퉁이를 가로지르지 않는다) */
  pathBearing: number;
  /** 경로를 따라 남은 거리(m) — 경로까지의 거리 포함 */
  remainingMeters: number;
  /** 경로에서 벗어난 거리(m) */
  offRouteMeters: number;
  /** 경로에서 REJOIN_METERS 넘게 벗어나 경로로 돌아가는 방향을 안내하는 중 */
  rejoining: boolean;
  /** 다음 꺾이는 지점(없으면 목적지까지 꺾임 없음) */
  nextTurn: {distanceMeters: number; direction: TurnDirection} | null;
  /** 경로 위 진행 거리(m) — 화면에 경로 선을 그릴 때 시작점 */
  alongMeters: number;
}

/** 길 방향을 볼 때 앞쪽으로 내다보는 거리(m). 단, 다음 꺾이는 지점을 넘지 않는다 */
export const LOOKAHEAD_METERS = 15;
/** 목적지까지 이 거리 안이면 도착 */
export const ARRIVE_METERS = 15;
/** 경로에서 이만큼 벗어나면 경로를 다시 찾는다 */
export const REROUTE_METERS = 40;
/** 경로에서 이만큼 벗어나면 "경로로 이동" — 가장 가까운 길 쪽을 가리킨다(그 안이면 GPS 오차로 보고 길 위에 있다고 본다) */
export const REJOIN_METERS = 10;
/** 방향이 이 이상 바뀌는 곳을 꺾이는 지점으로 본다 */
export const TURN_DEG = 35;
/** 꺾임은 꼭짓점 앞뒤 이 거리(m)의 방향으로 판단한다 — 보행로 데이터의 잔 굴곡을 꺾임으로 보지 않게 */
export const TURN_SMOOTH_METERS = 6;
/** 이 거리(m) 안에 붙어 있는 꺾임 후보는 하나로 본다(가장 크게 꺾이는 곳) */
export const TURN_MERGE_METERS = 8;
/** 꺾이는 지점까지 이 거리(m) 안이면 다음 길 방향을 안내한다 */
export const NEAR_TURN_METERS = 10;
const STRAIGHT_DEG = 25;
const BACK_DEG = 150;
const UTURN_DEG = 150;

/** 지역 평면(m) 좌표 — 캠퍼스 규모 근사 */
function toXY(p: Pt, origin: Pt): [number, number] {
  const kx = 111320 * Math.cos((origin.latitude * Math.PI) / 180);
  return [(p.longitude - origin.longitude) * kx, (p.latitude - origin.latitude) * 110574];
}

/** 경로 선분 길이와 누적 거리 */
export interface RouteMetrics {
  points: Pt[];
  cum: number[];
  total: number;
}

export function routeMetrics(points: Pt[]): RouteMetrics {
  const cum = [0];
  for (let i = 1; i < points.length; i++) {
    cum.push(
      cum[i - 1] + haversineMeters(points[i - 1].latitude, points[i - 1].longitude, points[i].latitude, points[i].longitude),
    );
  }
  return {points, cum, total: cum[cum.length - 1] ?? 0};
}

/** 경로 시작부터 along(m) 지점의 좌표(범위 밖이면 끝점) */
export function pointAt(m: RouteMetrics, along: number): Pt {
  const {points, cum} = m;
  if (along <= 0) {
    return points[0];
  }
  for (let i = 1; i < points.length; i++) {
    if (cum[i] >= along) {
      const seg = cum[i] - cum[i - 1];
      const t = seg === 0 ? 0 : (along - cum[i - 1]) / seg;
      return {
        latitude: points[i - 1].latitude + t * (points[i].latitude - points[i - 1].latitude),
        longitude: points[i - 1].longitude + t * (points[i].longitude - points[i - 1].longitude),
      };
    }
  }
  return points[points.length - 1];
}

/** 현재 위치를 경로에 투영: 진행 거리(along)와 경로까지 거리(dist) */
export function projectOnRoute(m: RouteMetrics, here: Pt): {along: number; dist: number} {
  const {points, cum} = m;
  let best = {dist: Infinity, along: 0};
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = toXY(points[i], here);
    const [bx, by] = toXY(points[i + 1], here);
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len2));
    const dist = Math.hypot(ax + t * dx, ay + t * dy);
    if (dist < best.dist) {
      best = {dist, along: cum[i] + t * (cum[i + 1] - cum[i])};
    }
  }
  return best;
}

const bearing = (a: Pt, b: Pt) => bearingDegrees(a.latitude, a.longitude, b.latitude, b.longitude);

/**
 * 경로의 꺾이는 지점. 꼭짓점마다 앞뒤 TURN_SMOOTH_METERS 구간의 방향 차이를 보고 TURN_DEG 이상이면 후보,
 * TURN_MERGE_METERS 안에 붙은 후보는 가장 크게 꺾이는 하나로 합친다.
 */
export function findTurns(m: RouteMetrics): Turn[] {
  const {points, cum, total} = m;
  const cands: Turn[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    const at = cum[i];
    const before = pointAt(m, Math.max(0, at - TURN_SMOOTH_METERS));
    const after = pointAt(m, Math.min(total, at + TURN_SMOOTH_METERS));
    const angle = signedDelta(bearing(points[i], after), bearing(before, points[i]));
    if (Math.abs(angle) >= TURN_DEG) {
      cands.push({along: at, angle, direction: Math.abs(angle) >= UTURN_DEG ? 'uturn' : angle > 0 ? 'right' : 'left'});
    }
  }
  const turns: Turn[] = [];
  for (const c of cands) {
    const last = turns[turns.length - 1];
    if (last && c.along - last.along <= TURN_MERGE_METERS) {
      if (Math.abs(c.angle) > Math.abs(last.angle)) {
        turns[turns.length - 1] = c;
      }
    } else {
      turns.push(c);
    }
  }
  return turns;
}

/**
 * 현재 위치를 경로에 투영해 진행 거리를 구하고 **길 위에서만** 따라갈 방향을 정한다. 순수 함수.
 * - 보통: 진행 지점에서 LOOKAHEAD 앞(단, 다음 꺾이는 지점까지만) 쪽 → 모퉁이를 가로지르지 않는다.
 * - 꺾이는 지점 NEAR_TURN 안: 꺾인 뒤의 길 방향.
 * - 경로에서 REJOIN 넘게 벗어남: 가장 가까운 길 쪽(조금 앞).
 * 방향은 현재 위치가 아니라 길 위 투영점에서 잰다 — GPS 가 옆으로 몇 m 틀려도 길과 나란한 방향을 가리킨다.
 */
export function guide(points: Pt[], here: Pt, azimuth: number): GuideState | null {
  if (points.length < 2) {
    return null;
  }
  const m = routeMetrics(points);
  const {along, dist} = projectOnRoute(m, here);
  const end = points[points.length - 1];
  const toEnd = haversineMeters(here.latitude, here.longitude, end.latitude, end.longitude);
  const remaining = Math.max(0, m.total - along) + dist;
  const turns = findTurns(m);
  const nextIdx = turns.findIndex(t => t.along > along + 0.5);
  const next = nextIdx >= 0 ? turns[nextIdx] : null;
  const following = nextIdx >= 0 && nextIdx + 1 < turns.length ? turns[nextIdx + 1] : null;
  const nextTurn = next ? {distanceMeters: Math.max(0, next.along - along), direction: next.direction} : null;
  if (toEnd <= ARRIVE_METERS) {
    return {
      instruction: 'arrived',
      relativeAngle: 0,
      pathBearing: bearing(here, end),
      remainingMeters: toEnd,
      offRouteMeters: dist,
      rejoining: false,
      nextTurn: null,
      alongMeters: along,
    };
  }

  const onPath = pointAt(m, along);
  const rejoining = dist > REJOIN_METERS;
  let pathBearing: number;
  if (rejoining) {
    pathBearing = bearing(here, pointAt(m, Math.min(m.total, along + 5)));
  } else if (next && next.along - along <= NEAR_TURN_METERS) {
    const turnPt = pointAt(m, next.along);
    const stop = Math.min(m.total, next.along + LOOKAHEAD_METERS, following ? following.along : Infinity);
    pathBearing = bearing(turnPt, pointAt(m, stop));
  } else {
    const stop = Math.min(m.total, along + LOOKAHEAD_METERS, next ? next.along : Infinity);
    const target = pointAt(m, stop);
    // 진행 지점과 목표가 거의 같으면(경로 끝 등) 현재 위치에서 끝점 방향
    pathBearing = stop - along > 0.5 ? bearing(onPath, target) : bearing(here, end);
  }

  const rel = signedDelta(pathBearing, azimuth);
  const abs = Math.abs(rel);
  const instruction: Instruction = abs <= STRAIGHT_DEG ? 'straight' : abs >= BACK_DEG ? 'back' : rel > 0 ? 'right' : 'left';
  return {
    instruction,
    relativeAngle: rel,
    pathBearing,
    remainingMeters: remaining,
    offRouteMeters: dist,
    rejoining,
    nextTurn,
    alongMeters: along,
  };
}

/** 다음 꺾이는 지점 안내 문구 */
export const TURN_TEXT: Record<TurnDirection, string> = {
  left: '왼쪽으로',
  right: '오른쪽으로',
  uturn: '되돌아서',
};

export const INSTRUCTION_TEXT: Record<Instruction, string> = {
  straight: '직진',
  left: '왼쪽으로',
  right: '오른쪽으로',
  back: '뒤로 돌아서',
  arrived: '도착',
};
