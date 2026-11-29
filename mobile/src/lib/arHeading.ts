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
