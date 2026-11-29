import {AR_INITIAL, arReducer, ArState} from '../src/lib/arSession';
import {createHeadingCalibrator, wrap360} from '../src/lib/arHeading';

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

  it('첫 샘플에서 오프셋을 잡고 이후 상대 변화를 따라간다', () => {
    const c = createHeadingCalibrator();
    expect(c.toAbsolute(10, null)).toBeNull(); // 나침반이 아직 없으면 보정 불가
    expect(c.toAbsolute(10, 100)).toBe(100); // 기준: 상대 10° = 절대 100°
    expect(c.toAbsolute(40, 999)).toBe(130); // 이후 나침반 값은 무시
    expect(c.toAbsolute(-20, 0)).toBe(70);
    c.reset();
    expect(c.toAbsolute(0, 5)).toBe(5);
  });
});
