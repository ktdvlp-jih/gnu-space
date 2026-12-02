/** 0~360 으로 정규화 */
export function wrap360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * 상대 yaw(임의 기준, 예: ARCore 월드)를 나침반 기준 절대 방위각으로 맞추는 보정기.
 * 첫 유효 샘플에서 오프셋을 정하고 이후에는 상대 yaw 의 변화만 따라간다.
 * 절대 방위각을 주는 소스(ARKit gravityAndHeading)는 보정이 필요 없다.
 */
export function createHeadingCalibrator() {
  let offset: number | null = null;
  return {
    /** 보정 전에는 null. compass 가 유효할 때 처음 한 번 기준을 잡는다. */
    toAbsolute(relativeYaw: number, compassAzimuth: number | null): number | null {
      if (offset === null) {
        if (compassAzimuth === null) {
          return null;
        }
        offset = wrap360(compassAzimuth - relativeYaw);
      }
      return wrap360(relativeYaw + offset);
    },
    reset() {
      offset = null;
    },
  };
}

/**
 * 방위각 순환 저역통과 필터. 최단 호로 보간하므로 359° ↔ 1° 경계에서 튀지 않는다.
 * alpha 가 클수록 빠르게 따라가고(0~1), 작을수록 부드럽다. 첫 값은 그대로 받아들인다.
 */
export function smoothAzimuth(prev: number | null, next: number, alpha = 0.3): number {
  if (prev === null) {
    return wrap360(next);
  }
  const diff = ((((next - prev) % 360) + 540) % 360) - 180;
  return wrap360(prev + diff * alpha);
}
