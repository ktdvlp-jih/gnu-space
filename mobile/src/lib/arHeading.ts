/** 0~360 으로 정규화 */
export function wrap360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** 나침반 보정에 모을 샘플 수 — 나침반 한 번의 값 대신 여러 번의 평균으로 기준을 잡는다(센서 50ms 주기면 약 0.5초) */
export const CALIBRATION_SAMPLES = 10;

/**
 * 상대 yaw(임의 기준, 예: ARCore 월드)를 나침반 기준 절대 방위각으로 맞추는 보정기.
 * 유효한 나침반 값이 들어올 때마다 (나침반 − 상대 yaw)를 모아 원형 평균하고, CALIBRATION_SAMPLES 개가 모이면 고정한다.
 * 이후에는 상대 yaw 의 변화만 따라간다. 고정 전에는 null(호출하는 쪽이 나침반 값을 그대로 쓴다).
 * 나침반이 아직 값을 받지 못했으면(compassAzimuth = null) 모으지 않는다 — 센서 초기값 0 으로 기준이 잡히지 않게.
 * 절대 방위각을 주는 소스(ARKit gravityAndHeading)는 보정이 필요 없다.
 */
export function createHeadingCalibrator(samples = CALIBRATION_SAMPLES) {
  let offset: number | null = null;
  let sx = 0;
  let sy = 0;
  let n = 0;
  return {
    toAbsolute(relativeYaw: number, compassAzimuth: number | null): number | null {
      if (offset === null) {
        if (compassAzimuth === null || !Number.isFinite(compassAzimuth) || !Number.isFinite(relativeYaw)) {
          return null;
        }
        const r = (wrap360(compassAzimuth - relativeYaw) * Math.PI) / 180;
        sx += Math.cos(r);
        sy += Math.sin(r);
        n += 1;
        if (n < samples) {
          return null;
        }
        offset = wrap360((Math.atan2(sy, sx) * 180) / Math.PI);
      }
      return wrap360(relativeYaw + offset);
    },
    /** 기준이 고정됐는가 */
    isCalibrated(): boolean {
      return offset !== null;
    },
    reset() {
      offset = null;
      sx = 0;
      sy = 0;
      n = 0;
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
