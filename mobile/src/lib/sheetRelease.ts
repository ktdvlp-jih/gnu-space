/**
 * 바텀시트를 놓는 순간 어느 단계로 갈지 정한다 — 모든 시트(건물 정보·주변 건물·AR 가상)가 같은 판정을 쓴다.
 * UI 스레드(Reanimated worklet)와 단위 테스트에서 똑같이 실행되도록 순수 함수로 둔다.
 *
 * 위치는 시트 윗변의 화면 y(px)다 — 값이 작을수록 높이 올라간 상태. 방향: -1 위, +1 아래, 0 없음.
 *
 * 판정 순서
 * 1. 시작 단계에서 거의 움직이지 않았으면: 빠르게 튕겼으면 그 방향으로 한 단계, 아니면 그대로.
 * 2. 마지막 움직임(놓기 직전 손가락 방향)이 이동 방향과 반대면 — 되돌리는 중 — 시작 단계로 돌아간다. 속도는 보지 않는다.
 * 3. 이미 지나친 단계까지는 간다. 그다음 단계 쪽으로 간격의 25%(24~96px) 이상 갔거나,
 *    시작 단계에서 그 방향으로 빠르게 튕겼으면 한 단계 더 간다.
 * 4. 그 밖에는 마지막으로 지나친 단계(없으면 시작 단계)로 돌아간다.
 */

export type SheetDirection = -1 | 0 | 1;

/** 이보다 적게 움직였으면 움직이지 않은 것으로 본다(px) */
export const RELEASE_SLOP = 6;
/** 다음 단계까지 간격의 이 비율 이상 끌면 넘어간다 */
export const ADVANCE_RATIO = 0.25;
export const ADVANCE_MIN = 24;
export const ADVANCE_MAX = 96;
/** 이 속도(px/s) 이상으로 놓으면 튕긴 것으로 본다 */
export const FLICK_VELOCITY = 400;
/** 손가락이 반대로 이만큼(px) 움직여야 방향이 바뀐 것으로 본다 — 손을 뗄 때의 작은 떨림은 무시한다 */
export const REVERSE_SLOP = 8;

export interface ReleaseInput {
  /** 단계 위치(시트 윗변 y). 순서는 상관없다 */
  detents: number[];
  /** 끌기 시작한 단계의 위치(애니메이션 중에 잡았으면 그 애니메이션의 목표) */
  startPosition: number;
  /** 놓는 순간 시트 윗변 위치 */
  releasePosition: number;
  /** 놓는 순간 손가락 속도(px/s, 아래 +) */
  velocity: number;
  /** 놓기 직전 손가락의 마지막 움직임 방향 */
  lastDirection: SheetDirection;
}

function sign(value: number): SheetDirection {
  'worklet';
  return value > 0 ? 1 : value < 0 ? -1 : 0;
}

function nearestIndex(sorted: number[], position: number): number {
  'worklet';
  let best = 0;
  for (let i = 1; i < sorted.length; i++) {
    if (Math.abs(sorted[i] - position) < Math.abs(sorted[best] - position)) {
      best = i;
    }
  }
  return best;
}

/** 놓았을 때 갈 단계의 위치를 돌려준다 */
export function resolveRelease({detents, startPosition, releasePosition, velocity, lastDirection}: ReleaseInput): number {
  'worklet';
  const sorted = detents.slice().sort((a, b) => a - b);
  const start = nearestIndex(sorted, startPosition);
  const moved = releasePosition - sorted[start];
  const flickDir: SheetDirection = Math.abs(velocity) >= FLICK_VELOCITY ? sign(velocity) : 0;
  if (Math.abs(moved) < RELEASE_SLOP) {
    // 아주 짧고 빠른 튕김은 손가락 이동이 끌기가 인식되는 순간에 한꺼번에 들어와 시트가 거의 움직이지 않은 채 끝난다
    // (속도만 남는다). 이때는 속도 방향으로 한 단계 넘어간다. 느리면 탭·떨림으로 보고 그대로 둔다.
    const next = start + flickDir;
    return flickDir !== 0 && next >= 0 && next < sorted.length ? sorted[next] : sorted[start];
  }
  const dir = sign(moved);
  // 빠르게 움직이고 있으면 그 방향이 마지막 움직임이다. 느리면 따라온 방향 기록을 쓴다.
  const finalDir = flickDir !== 0 ? flickDir : lastDirection;
  if (finalDir !== 0 && finalDir !== dir) {
    return sorted[start];
  }
  // 이미 지나친 단계(아래·위로 계속 끌어 단계를 넘어선 경우)
  let base = start;
  while (base + dir >= 0 && base + dir < sorted.length && (releasePosition - sorted[base + dir]) * dir >= 0) {
    base += dir;
  }
  const next = base + dir;
  if (next < 0 || next >= sorted.length) {
    return sorted[base];
  }
  const gap = Math.abs(sorted[next] - sorted[base]);
  const threshold = Math.min(ADVANCE_MAX, Math.max(ADVANCE_MIN, gap * ADVANCE_RATIO));
  const progress = (releasePosition - sorted[base]) * dir;
  if (progress >= threshold || (base === start && flickDir === dir)) {
    return sorted[next];
  }
  return sorted[base];
}

/**
 * 끄는 동안 손가락의 마지막 움직임 방향을 따라간다. 반대로 REVERSE_SLOP 이상 움직여야 방향이 바뀐다.
 * state: [방향, 기준점(그 방향으로 가장 멀리 간 손가락 위치)]
 */
export function trackDirection(state: {direction: SheetDirection; extreme: number}, translation: number): {direction: SheetDirection; extreme: number} {
  'worklet';
  const {direction, extreme} = state;
  if (direction === 0) {
    const d = translation - extreme;
    return Math.abs(d) >= REVERSE_SLOP ? {direction: sign(d), extreme: translation} : state;
  }
  // 같은 방향으로 더 갔으면 기준점을 옮긴다
  if ((translation - extreme) * direction > 0) {
    return {direction, extreme: translation};
  }
  // 반대로 충분히 되돌아왔으면 방향을 바꾼다
  if ((extreme - translation) * direction >= REVERSE_SLOP) {
    return {direction: (direction * -1) as SheetDirection, extreme: translation};
  }
  return state;
}

/**
 * 끄는 동안의 손가락 속도 추정(px/s, 아래 +). 놓는 순간 제스처 라이브러리가 주는 속도가 0 으로 오는 경우가 있다
 * (Android 에서 목록 위에서 시작한 짧은 튕김 약 5번에 1번 — 에뮬레이터 측정). 그때 이 추정으로 보완한다.
 * t 는 ms. 같은 시각에 들어온 이동은 기준점을 그대로 두어 다음 표본에서 함께 계산한다.
 */
export interface VelocityTrack {
  v: number;
  t: number;
  y: number;
  /** 속도를 잰 횟수(0 이면 아직 시작점만 있다) */
  n: number;
}

export const EMPTY_TRACK: VelocityTrack = {v: 0, t: 0, y: 0, n: 0};
/** 마지막 이동이 이보다 오래전이면(손가락을 멈췄다 놓음) 추정 속도를 쓰지 않는다(ms) */
export const VELOCITY_STALE_MS = 60;

export function trackVelocity(s: VelocityTrack, y: number, t: number): VelocityTrack {
  'worklet';
  if (s.t === 0) {
    return {v: 0, t, y, n: 0};
  }
  const dt = t - s.t;
  if (dt <= 0) {
    return s;
  }
  const inst = ((y - s.y) / dt) * 1000;
  // 첫 측정이거나 표본 사이가 길면(느린 이동·멈춤) 새 값만, 아니면 앞의 값과 섞어 튀는 값을 누른다
  const v = s.n === 0 || dt > 100 ? inst : s.v * 0.4 + inst * 0.6;
  return {v, t, y, n: s.n + 1};
}

/**
 * 놓는 순간 판정에 쓸 속도. 라이브러리 값을 기본으로 하고 손가락 이동 표본으로 잰 추정으로 보완한다.
 * - 이동 표본이 없거나 시트가 거의 움직이지 않았으면(이동이 끌기 인식 순간 한꺼번에 들어온 짧은 튕김) 라이브러리 값만 쓸 수 있다.
 * - 손가락을 멈췄다 놓았으면(마지막 이동이 60ms 보다 오래전) 0. Android 에서 아래로 끌다 멈춰 놓았는데
 *   라이브러리가 반대 방향으로 -476 을 준 경우가 있었다(에뮬레이터 측정).
 * - 움직이는 중에 놓았으면: 방향이 다르면 추정, 같으면 둘 중 큰 값. Android 에서 목록 위 튕김의 라이브러리 속도가 0 으로 오는 경우가 있고(약 5번에 1번),
 *   추정은 이벤트가 몰려 들어오면 조금 낮게 나올 수 있어서다.
 */
export function releaseVelocity(reported: number, s: VelocityTrack, now: number, moved: number): number {
  'worklet';
  if (s.n === 0 || Math.abs(moved) < RELEASE_SLOP) {
    return reported;
  }
  if (now - s.t > VELOCITY_STALE_MS) {
    return 0;
  }
  // 방향이 서로 다르면 손가락 표본이 맞다(Android 측정: 위로 끌고 멈춤 → 라이브러리 +363)
  if (Math.sign(s.v) !== Math.sign(reported)) {
    return s.v;
  }
  return Math.abs(s.v) > Math.abs(reported) ? s.v : reported;
}
