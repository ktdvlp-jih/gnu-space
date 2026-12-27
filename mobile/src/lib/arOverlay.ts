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
/** 거리뷰 확대 시 세로 화면 가로 시야각은 약 9° 까지 좁아진다(config/ar.ts FOV_MIN 참고) */
const MIN_FOV = 5;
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

/**
 * tan 투영 x 좌표(px): 화면 가장자리(Δθ = FOV/2)에서 0 또는 width.
 * 90° 근처에서 무한대로 가지 않도록 |Δθ| 는 85° 로 자른다(시야 밖으로 빠지는 라벨의 퇴장 위치에 쓴다).
 */
export function projectX(delta: number, fovDeg: number, width: number): number {
  const half = Math.min(MAX_FOV, Math.max(MIN_FOV, fovDeg)) / 2;
  const d = Math.max(-85, Math.min(85, delta));
  return width / 2 + (width / 2) * (Math.tan((d * Math.PI) / 180) / Math.tan((half * Math.PI) / 180));
}

/** 가장자리 페이드: u = |Δθ|/(FOV/2) */
export function edgeOpacity(u: number): number {
  if (u <= FADE_START) {
    return 1;
  }
  return Math.max(0, 1 - (u - FADE_START) / (1 - FADE_START));
}

/** 상한 거리(t=1)의 건물이 갖는 투명도. 가까울수록 1(진함) → 멀수록 연해진다. */
export const FAR_OPACITY = 0.85;

/** 거리 비율 t(0~1) → 투명도(1 → FAR_OPACITY). 시야 가장자리 페이드와 곱해진다. */
export function distanceOpacity(t: number): number {
  return 1 - (1 - FAR_OPACITY) * Math.min(1, Math.max(0, t));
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

  const isPinned = (c: Candidate) => o.pinnedId != null && c.id === o.pinnedId;

  // 1) 컷: 이미 보이던 건물은 더 너그러운 이탈 조건을 쓴다. 목적지는 거리 상한에 걸리지 않는다(시야각만 적용).
  const visible = all.filter(c => {
    const was = prev.has(c.id);
    if (c.absDelta > half + (was ? HYST_DEG : 0)) {
      return false;
    }
    return isPinned(c) || c.distanceMeters <= o.maxDistance + (was ? HYST_METERS : 0);
  });

  // 2) 순위: 실제 시야 안(|Δθ| ≤ half)이 먼저, 그 안에서 가까운 순. 이미 보이던 건물은 거리 보너스.
  //    히스테리시스로만 남아 있는(시야 밖, 투명) 건물이 시야 안 건물의 개수 자리를 빼앗지 않게 뒤로 보낸다.
  const inView = (c: Candidate) => (c.absDelta <= half ? 0 : 1);
  const rank = (c: Candidate) => c.distanceMeters - (prev.has(c.id) ? KEEP_BONUS_METERS : 0);
  visible.sort((a, b) => inView(a) - inView(b) || rank(a) - rank(b));
  const pinned = visible.find(c => isPinned(c) && inView(c) === 0);
  let chosen = visible.slice(0, o.maxCount);
  if (pinned && !chosen.includes(pinned)) {
    chosen = [...chosen.slice(0, Math.max(0, o.maxCount - 1)), pinned];
  }

  // 시야 밖 목적지 안내(가장자리 화살표) — 실제 시야각 밖이면 항상 알린다
  let pinnedEdge: PinnedEdge | null = null;
  if (o.pinnedId != null && !pinned) {
    const p = all.find(isPinned);
    if (p) {
      pinnedEdge = {id: p.id, name: p.name, side: p.delta < 0 ? 'left' : 'right', distanceMeters: p.distanceMeters};
    }
  }

  // 3~4) 원근·x 좌표. 배치 순서: 목적지 → 시야 안 가까운 순(보이던 건물 우선) → 시야 밖 잔류
  const ordered = [...chosen].sort(
    (a, b) => Number(isPinned(b)) - Number(isPinned(a)) || inView(a) - inView(b) || rank(a) - rank(b),
  );
  const items = ordered.map(c => {
    const t = Math.min(1, Math.max(0, c.distanceMeters / Math.max(1, o.maxDistance)));
    const scale = 1 - (1 - MIN_SCALE) * t;
    const width = estimateLabelWidth(c.name);
    // tan 투영: 화면 가장자리(Δθ = half)에서 x = 0 또는 viewport.width
    const x = projectX(c.delta, o.fovDeg, o.viewport.width);
    return {c, t, scale, width, x, sw: width * scale, sh: LABEL_HEIGHT * scale};
  });

  // 5) 행 배치: 컷을 통과한 최종 대상만으로 계산한다
  const tops = assignRows(
    items.map(i => ({x: i.x, sw: i.sw, sh: i.sh, t: i.t})),
    o.band,
  );
  const markers: OverlayMarker[] = [];
  items.forEach((i, idx) => {
    const top = tops[idx];
    if (top === null) {
      return;
    }
    markers.push({
      ...i.c,
      angle: i.c.delta,
      x: i.x,
      // 축소는 중심 기준이므로 박스 top 은 축소 전 높이로 환산
      y: top - (LABEL_HEIGHT - i.sh) / 2,
      width: i.width,
      height: LABEL_HEIGHT,
      scale: i.scale,
      opacity: edgeOpacity(i.c.absDelta / half) * distanceOpacity(i.t),
      // 목적지는 항상 맨 위, 그 외 가까울수록 위
      zIndex: isPinned(i.c) ? 2000 : Math.max(1, Math.round(1000 - i.c.distanceMeters)),
      t: i.t,
      color: COLLEGE_COLORS[i.c.college ?? ''] ?? '#4CAF50',
    });
  });
  // 다음 프레임의 히스테리시스 기준: 실제로 배치된(표시 대상) 건물
  return {markers, visibleIds: new Set(markers.map(m => m.id)), pinnedEdge};
}

export interface RowInput {
  /** 라벨 가로 중심(px) */
  x: number;
  /** 축소 후 폭·높이(px) */
  sw: number;
  sh: number;
  /** 거리 비율 0(가까움)~1(상한) */
  t: number;
}

/**
 * 라벨을 세로 구간에 배치한다. 입력 순서가 우선순위다(앞선 라벨이 자리를 먼저 차지).
 * 가까울수록 구간 아래, 멀수록 위에 두고, 이미 놓인 라벨과 겹치면(축소된 박스 기준) 한 칸씩 위로 올린다.
 * 구간 위를 넘으면 자리가 없는 것으로 보고 null(버림)을 돌려준다. 결과는 입력과 같은 순서의 top(px).
 */
export function assignRows(inputs: RowInput[], band: {top: number; bottom: number}): (number | null)[] {
  const bandH = Math.max(0, band.bottom - band.top);
  const placed: Rect[] = [];
  return inputs.map(({x, sw, sh, t}) => {
    // 부동소수점 오차로 구간 위(top)를 살짝 넘어 버려지지 않도록 구간 안으로 고정한다
    const idealTop = Math.max(band.top, band.bottom - sh - (bandH - sh) * t);
    let top = Math.min(idealTop, band.bottom - sh);
    let rect: Rect = {l: x - sw / 2, r: x + sw / 2, t: top, b: top + sh};
    let guard = 0;
    while (placed.some(r => overlaps(r, rect)) && guard < 20) {
      top -= sh + LABEL_GAP;
      rect = {l: x - sw / 2, r: x + sw / 2, t: top, b: top + sh};
      guard += 1;
    }
    if (rect.t < band.top || guard >= 20) {
      return null;
    }
    placed.push(rect);
    return top;
  });
}
