export type SwipeDirection = 'up' | 'down' | null;

/** 이만큼 끌었거나(px) */
export const SWIPE_MIN_DISTANCE = 24;
/** 이만큼 빠르게 튕겼으면(px/ms) 밀기로 본다 */
export const SWIPE_MIN_VELOCITY = 0.4;
/** 이보다 작은 움직임은 탭 */
const TAP_SLOP = 8;

/** 손가락을 뗀 순간의 세로 이동량·속도로 밀기 방향을 정한다. 방향이 엇갈리면(되돌리는 중) 이동 방향을 따른다. */
export function swipeDirection(dy: number, vy: number): SwipeDirection {
  if (Math.abs(dy) < TAP_SLOP) {
    return null;
  }
  if (dy < 0 && (dy <= -SWIPE_MIN_DISTANCE || vy <= -SWIPE_MIN_VELOCITY)) {
    return 'up';
  }
  if (dy > 0 && (dy >= SWIPE_MIN_DISTANCE || vy >= SWIPE_MIN_VELOCITY)) {
    return 'down';
  }
  return null;
}
