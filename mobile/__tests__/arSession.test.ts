import {AR_INITIAL, arReducer, ArState} from '../src/lib/arSession';
import {CALIBRATION_SAMPLES, createHeadingCalibrator, wrap360} from '../src/lib/arHeading';

describe('arReducer (순차 세션 전환)', () => {
  const resolved = (supported: boolean, enabled = true): ArState =>
    arReducer(AR_INITIAL, {type: 'SUPPORT_RESOLVED', supported, enabled});

  it('지원+활성이면 native, 아니면 camera', () => {
    expect(resolved(true).phase).toBe('native');
    expect(resolved(false).phase).toBe('camera');
    expect(resolved(true, false).phase).toBe('camera');
  });

  it('미지원 기기에서는 사유를 남기고, 기능을 꺼 둔 경우에는 사유가 없다', () => {
    expect(resolved(false).fallbackReason).toContain('지원하지');
    expect(resolved(true, false).fallbackReason).toBeNull();
  });

  it('native 오류 → releasing(아무도 카메라를 잡지 않음) → RELEASED 후 camera', () => {
    let s = resolved(true);
    s = arReducer(s, {type: 'NATIVE_ERROR', code: 'failed', message: 'x'});
    expect(s.phase).toBe('releasing');
    s = arReducer(s, {type: 'RELEASED'});
    expect(s.phase).toBe('camera');
  });

  it('native 에서 camera 로 직행하는 전이는 없다 (항상 releasing 경유)', () => {
    const s = resolved(true);
    expect(arReducer(s, {type: 'RELEASED'}).phase).toBe('native');
    const err = arReducer(s, {type: 'NATIVE_ERROR', code: 'failed'});
    expect(err.phase).not.toBe('camera');
  });

  it('권한 거부는 denied 에서 멈춘다(카메라로 폴백하지 않음)', () => {
    const s = arReducer(resolved(true), {type: 'NATIVE_ERROR', code: 'permissionDenied'});
    expect(s.phase).toBe('denied');
    expect(arReducer(s, {type: 'RELEASED'}).phase).toBe('denied');
  });

  it('중복 오류·늦은 이벤트는 무시한다', () => {
    let s = resolved(true);
    s = arReducer(s, {type: 'NATIVE_ERROR', code: 'failed'});
    expect(arReducer(s, {type: 'NATIVE_ERROR', code: 'failed'})).toBe(s);
    const cam = resolved(false);
    expect(arReducer(cam, {type: 'NATIVE_ERROR', code: 'failed'})).toBe(cam);
    expect(arReducer(cam, {type: 'SUPPORT_RESOLVED', supported: true, enabled: true})).toBe(cam);
  });
});

describe('heading', () => {
  it('wrap360', () => {
    expect(wrap360(-10)).toBe(350);
    expect(wrap360(370)).toBe(10);
  });

  it('샘플 수를 1 로 두면 첫 샘플에서 오프셋을 잡고 이후 상대 변화를 따라간다', () => {
    const c = createHeadingCalibrator(1);
    expect(c.toAbsolute(10, null)).toBeNull(); // 나침반이 아직 없으면 보정 불가
    expect(c.toAbsolute(10, 100)).toBe(100); // 기준: 상대 10° = 절대 100°
    expect(c.toAbsolute(40, 999)).toBe(130); // 이후 나침반 값은 무시
    expect(c.toAbsolute(-20, 0)).toBe(70);
    c.reset();
    expect(c.toAbsolute(0, 5)).toBe(5);
  });

  it('기본값: 나침반 여러 샘플의 원형 평균으로 기준을 잡는다(한 번 튄 값에 휘둘리지 않는다)', () => {
    const c = createHeadingCalibrator(CALIBRATION_SAMPLES);
    // 상대 yaw 0 에서 나침반이 100° 근처로 떨린다(한 번은 크게 튐)
    const compass = [98, 102, 99, 101, 100, 130, 100, 99, 101, 70];
    compass.slice(0, -1).forEach(v => expect(c.toAbsolute(0, v)).toBeNull()); // 모으는 중에는 null
    expect(c.isCalibrated()).toBe(false);
    const abs = c.toAbsolute(0, compass[compass.length - 1])!;
    expect(c.isCalibrated()).toBe(true);
    expect(Math.abs(abs - 100)).toBeLessThan(1);
    expect(c.toAbsolute(30, 999)).toBeCloseTo(wrap360(abs + 30), 6); // 고정 후 나침반은 무시
  });

  it('0/360 경계를 넘는 나침반 값도 평균이 북쪽 근처다', () => {
    const c = createHeadingCalibrator(4);
    [358, 2, 359, 1].forEach(v => c.toAbsolute(0, v));
    const abs = c.toAbsolute(0, 0)!;
    expect(Math.min(abs, 360 - abs)).toBeLessThan(1);
  });

  it('나침반이 아직 값을 못 받았으면(null) 모으지 않는다 — 센서 초기값 0 으로 기준이 잡히지 않는다', () => {
    const c = createHeadingCalibrator(2);
    for (let i = 0; i < 5; i++) {
      expect(c.toAbsolute(10, null)).toBeNull();
    }
    expect(c.isCalibrated()).toBe(false);
    c.toAbsolute(10, 100);
    expect(c.toAbsolute(10, 100)).toBe(100);
  });
});
