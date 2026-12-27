import {CAMERA_FOV_DEG, FOV_ADJUST_MAX, FOV_MAX, FOV_MIN, PANORAMA_DEFAULT_FOV} from '../src/config/ar';
import {applyFovAdjust, panoramaHorizontalFov, resolveCameraFov} from '../src/lib/fov';

const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;

describe('panoramaHorizontalFov — 네이버 거리뷰 fov(긴 변 기준) → 가로 시야각', () => {
  const portrait = {width: 390, height: 700};

  it('세로 화면에서는 fov 보다 좁다: tan(h/2) = tan(fov/2)·W/H', () => {
    const h = panoramaHorizontalFov(100, portrait);
    expect(h).toBeCloseTo(deg(2 * Math.atan(Math.tan(rad(50)) * (390 / 700))), 6);
    expect(h).toBeGreaterThan(60);
    expect(h).toBeLessThan(70);
  });

  it('가로 화면(가로가 긴 변)·정사각형에서는 fov 그대로', () => {
    expect(panoramaHorizontalFov(100, {width: 700, height: 390})).toBeCloseTo(100, 6);
    expect(panoramaHorizontalFov(80, {width: 500, height: 500})).toBeCloseTo(80, 6);
  });

  it('longEdgeBasis=false 면 fov 를 가로 시야각으로 그대로 쓴다', () => {
    expect(panoramaHorizontalFov(100, portrait, false)).toBe(100);
  });

  it('최대 확대(fov 20)에서는 세로 화면 가로 시야각이 약 11° 까지 좁아진다', () => {
    const h = panoramaHorizontalFov(20, portrait);
    expect(h).toBeGreaterThan(FOV_MIN);
    expect(h).toBeLessThan(12);
  });

  it('비정상 fov 는 거리뷰 초기값으로 환산하고, 크기를 모르면(0) 환산하지 않는다', () => {
    const def = panoramaHorizontalFov(PANORAMA_DEFAULT_FOV, portrait);
    expect(panoramaHorizontalFov(NaN, portrait)).toBeCloseTo(def, 6);
    expect(panoramaHorizontalFov(0, portrait)).toBeCloseTo(def, 6);
    expect(panoramaHorizontalFov(180, portrait)).toBeCloseTo(def, 6);
    expect(panoramaHorizontalFov(90, {width: 0, height: 0})).toBe(90);
  });
});

describe('resolveCameraFov — AR 현장 카메라 시야각', () => {
  it('측정값이 없으면 기본값(세로 60°)', () => {
    expect(resolveCameraFov()).toEqual({deg: CAMERA_FOV_DEG, source: 'camera-default'});
    expect(resolveCameraFov(null)).toEqual({deg: CAMERA_FOV_DEG, source: 'camera-default'});
  });
  it('정상 범위(25~100°) 측정값은 그대로 쓴다', () => {
    expect(resolveCameraFov(52.3)).toEqual({deg: 52.3, source: 'camera-measured'});
  });
  it('범위 밖·NaN 은 기본값으로 돌린다', () => {
    for (const v of [NaN, Infinity, 10, 140]) {
      expect(resolveCameraFov(v).source).toBe('camera-default');
    }
  });
});

describe('applyFovAdjust — 수동 보정', () => {
  it('자동값에 보정을 더한다', () => {
    expect(applyFovAdjust(60, 5)).toBe(65);
    expect(applyFovAdjust(60, -10)).toBe(50);
  });
  it('보정은 ±FOV_ADJUST_MAX 로 제한된다', () => {
    expect(applyFovAdjust(60, 100)).toBe(60 + FOV_ADJUST_MAX);
    expect(applyFovAdjust(60, -100)).toBe(60 - FOV_ADJUST_MAX);
  });
  it('결과는 FOV_MIN~FOV_MAX 로 제한된다', () => {
    expect(applyFovAdjust(10, -30)).toBe(FOV_MIN);
    expect(applyFovAdjust(110, 30)).toBe(FOV_MAX);
  });
});
