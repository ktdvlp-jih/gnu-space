import {bearingDegrees} from '../hooks/useSensors';
import type {NearbyBuilding} from '../types/building';

const COLLEGE_COLORS: Record<string, string> = {
  본부: '#2196F3',
  약학대학: '#9C27B0',
  자연과학대학: '#4CAF50',
  인문대학: '#FF9800',
  법과대학: '#795548',
  경영대학: '#E91E63',
  사회과학대학: '#00BCD4',
  기숙사: '#607D8B',
};

/** 상태바용 문구: 좌표가 속한 건물(근사 외곽). 없으면 null */
export function containingLabel(
  containing: {name: string; footprintSource: string | null}[] | undefined,
): string | null {
  const first = containing?.[0];
  if (!first) {
    return null;
  }
  return first.footprintSource === 'approx-buffer-20m'
    ? `${first.name} 부근`
    : `${first.name} 내부`;
}

/** 화면에 그릴 마커 하나(모든 좌표는 오버레이 컨테이너 기준 px) */
export interface OverlayMarker extends NearbyBuilding {
  /** 라벨 가로 중심 */
  x: number;
  /** 배치할 때의 방위 차(건물 방위 − 현재 방위, −180~180) */
  angle: number;
  /** 라벨 위쪽(축소 전 기준 박스) */
  y: number;
  /** 축소 전 라벨 폭·높이 */
  width: number;
  height: number;
  /** 거리 기반 축소(1 가까움 → MIN_SCALE 멂) */
  scale: number;
  /** 시야 가장자리에서 0 으로 사라진다 */
  opacity: number;
  /** 가까울수록 위 */
  zIndex: number;
  /** 거리 비율 0(가까움)~1(상한) — 배경색·투명도 보간에 쓴다 */
  t: number;
  color: string;
}

/** 시야 밖 목적지(pin)가 어느 쪽에 있는지 — 라벨 대신 가장자리 화살표로 안내한다(clamp 로 붙이지 않는다) */
export interface PinnedEdge {
  id: number;
  name: string;
  side: 'left' | 'right';
  distanceMeters: number;
}

export interface OverlayOptions {
  position: {latitude: number; longitude: number} | null | undefined;
  nearby: NearbyBuilding[] | undefined;
  /** 현재 방위각(0~360, 북쪽 기준) */
  azimuth: number;
  /** 가로 시야각(도) */
  fovDeg: number;
  maxDistance: number;
  maxCount: number;
  /** 라벨을 배치할 컨테이너 크기(px) */
  viewport: {width: number; height: number};
  /** 라벨이 놓일 수 있는 세로 구간(px, viewport 기준) */
  band: {top: number; bottom: number};
  /** 직전에 보이던 건물 id — 경계 깜빡임 방지(히스테리시스)에 쓴다 */
  prevVisibleIds?: ReadonlySet<number>;
  /** 목적지: 개수 상한에 밀리지 않고, 시야 밖이면 pinnedEdge 로 알려 준다 */
  pinnedId?: number | null;
}

export interface OverlayResult {
  markers: OverlayMarker[];
  /** 다음 호출의 prevVisibleIds 로 넘긴다 */
  visibleIds: Set<number>;
  pinnedEdge: PinnedEdge | null;
}

/** 시야 가장자리 이 비율 안쪽부터 투명해진다(0.8 → u 0.8~1.0 구간에서 1→0) */
export const FADE_START = 0.8;
/** 이미 보이던 건물은 시야각을 이만큼(도) 벗어나야 사라진다 */
export const HYST_DEG = 4;
/** 이미 보이던 건물은 거리 상한을 이만큼(m) 넘어야 사라진다 */
export const HYST_METERS = 15;
/** 이미 보이던 건물은 순위 계산에서 이만큼(m) 가깝게 취급한다(순위 뒤바뀜 깜빡임 방지) */
export const KEEP_BONUS_METERS = 10;
export const MIN_SCALE = 0.82;
const LABEL_HEIGHT = 44;
const LABEL_GAP = 6;
const LABEL_FONT = 15;
/** 좌우 패딩 + 거리 글자(예: 120m) */
const LABEL_PAD = 68;
const MIN_FOV = 20;
const MAX_FOV = 160;

/** -180..180 으로 정규화한 방위 차이(건물 방위 - 현재 방위) */
export function signedDelta(bearing: number, azimuth: number): number {
  return ((((bearing - azimuth) % 360) + 540) % 360) - 180;
}

/** 라벨 폭 추정(RN 은 텍스트 폭을 동기로 잴 수 없다). 한글·CJK 는 글자 크기, 그 외는 0.6배. */
export function estimateLabelWidth(name: string): number {
  let w = 0;
  for (const ch of name) {
    w += /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af\u4e00-\u9fff]/.test(ch) ? LABEL_FONT : LABEL_FONT * 0.6;
  }
  return Math.max(80, Math.round(w + LABEL_PAD));
}

/** 가장자리 페이드: u = |Δθ|/(FOV/2) */
export function edgeOpacity(u: number): number {
  if (u <= FADE_START) {
    return 1;
  }
  return Math.max(0, 1 - (u - FADE_START) / (1 - FADE_START));
}

interface Candidate extends NearbyBuilding {
  delta: number;
  absDelta: number;
}

interface Rect {
  l: number;
  r: number;
  t: number;
  b: number;
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
}

/**
 * 현재(또는 가상) 위치·방위각·시야각에서 보이는 건물 라벨만 골라 배치한다. 순수 함수 —
 * 센서·카메라에 의존하지 않는다. AR 현장과 AR 가상이 같은 계산을 쓴다.
 *
 * 1) 시야각 컷(+히스테리시스)과 거리 상한 → 2) 가까운 순 개수 상한(목적지는 예외)
 * 3) 원근(거리 비율로 축소·z순서) → 4) tan 투영 x 좌표 → 5) 가까울수록 아래에 놓고 겹치면 위로 올림(구간 밖이면 버림)
 */
export function computeOverlays(o: OverlayOptions): OverlayResult {
  const empty: OverlayResult = {markers: [], visibleIds: new Set(), pinnedEdge: null};
  if (!o.position || !o.nearby) {
    return empty;
  }
  const half = Math.min(MAX_FOV, Math.max(MIN_FOV, o.fovDeg)) / 2;
  const prev = o.prevVisibleIds ?? new Set<number>();
  const pos = o.position;

  const all: Candidate[] = o.nearby.map(b => {
    const delta = signedDelta(bearingDegrees(pos.latitude, pos.longitude, b.latitude, b.longitude), o.azimuth);
    return {...b, delta, absDelta: Math.abs(delta)};
  });

  // 1) 컷: 이미 보이던 건물은 더 너그러운 이탈 조건을 쓴다
  const visible = all.filter(c => {
    const was = prev.has(c.id);
    const degLimit = half + (was ? HYST_DEG : 0);
    const distLimit = o.maxDistance + (was ? HYST_METERS : 0);
    return c.absDelta <= degLimit && c.distanceMeters <= distLimit;
  });

  // 2) 순위: 이미 보이던 건물에 거리 보너스, 목적지는 항상 포함
  const rank = (c: Candidate) => c.distanceMeters - (prev.has(c.id) ? KEEP_BONUS_METERS : 0);
  visible.sort((a, b) => rank(a) - rank(b));
  const pinned = o.pinnedId != null ? visible.find(c => c.id === o.pinnedId) : undefined;
  let chosen = visible.slice(0, o.maxCount);
  if (pinned && !chosen.includes(pinned)) {
    chosen = [...chosen.slice(0, Math.max(0, o.maxCount - 1)), pinned];
  }

  // 시야 밖 목적지 안내(가장자리 화살표)
  let pinnedEdge: PinnedEdge | null = null;
  if (o.pinnedId != null && !pinned) {
    const p = all.find(c => c.id === o.pinnedId);
    if (p) {
      pinnedEdge = {id: p.id, name: p.name, side: p.delta < 0 ? 'left' : 'right', distanceMeters: p.distanceMeters};
    }
  }

  // 3~5) 배치: 가까운 것부터 놓아 가까운 라벨이 자리를 우선 차지한다
  const tanHalf = Math.tan((half * Math.PI) / 180);
  const bandH = Math.max(0, o.band.bottom - o.band.top);
  const placed: Rect[] = [];
  const markers: OverlayMarker[] = [];
  const byNear = [...chosen].sort((a, b) => a.distanceMeters - b.distanceMeters);
  for (const c of byNear) {
    const t = Math.min(1, Math.max(0, c.distanceMeters / Math.max(1, o.maxDistance)));
    const scale = 1 - (1 - MIN_SCALE) * t;
    const width = estimateLabelWidth(c.name);
    const height = LABEL_HEIGHT;
    const sw = width * scale;
    const sh = height * scale;
    // tan 투영: 화면 가장자리(Δθ = half)에서 x = 0 또는 viewport.width
    const x = o.viewport.width / 2 + (o.viewport.width / 2) * (Math.tan((c.delta * Math.PI) / 180) / tanHalf);
    // 가까울수록 아래(구간 맨 아래), 멀수록 위
    // 부동소수점 오차로 구간 위(top)를 살짝 넘어 버려지지 않도록 구간 안으로 고정한다
    const idealTop = Math.max(o.band.top, o.band.bottom - sh - (bandH - sh) * t);
    let top = Math.min(idealTop, o.band.bottom - sh);
    let rect: Rect = {l: x - sw / 2, r: x + sw / 2, t: top, b: top + sh};
    // 겹치면 위로 올린다. 구간 위를 넘으면 버린다.
    let guard = 0;
    while (placed.some(r => overlaps(r, rect)) && guard < 20) {
      top -= sh + LABEL_GAP;
      rect = {l: x - sw / 2, r: x + sw / 2, t: top, b: top + sh};
      guard += 1;
    }
    if (rect.t < o.band.top || guard >= 20) {
      continue;
    }
    placed.push(rect);
    markers.push({
      ...c,
      angle: c.delta,
      x,
      // 축소는 중심 기준이므로 박스 top 은 축소 전 높이로 환산
      y: rect.t - (height - sh) / 2,
      width,
      height,
      scale,
      opacity: edgeOpacity(c.absDelta / half),
      zIndex: Math.round(1000 - c.distanceMeters),
      t,
      color: COLLEGE_COLORS[c.college ?? ''] ?? '#4CAF50',
    });
  }
  return {markers, visibleIds: new Set(chosen.map(c => c.id)), pinnedEdge};
}
