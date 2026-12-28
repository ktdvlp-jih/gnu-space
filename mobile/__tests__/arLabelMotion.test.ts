import {createAngleAverager, exitX, shouldMove, withExiting, LABEL_DEADBAND_PX, type DisplayMarker} from '../src/lib/arLabelMotion';
import {computeOverlays, projectX, type OverlayMarker} from '../src/lib/arOverlay';

const pos = {latitude: 35.1532, longitude: 128.0986};
const at = (id: number, dNorthM: number, dEastM: number) => ({
  id,
  name: `건물${id}`,
  college: null,
  latitude: pos.latitude + dNorthM / 110574,
  longitude: pos.longitude + dEastM / (111320 * Math.cos((35.1532 * Math.PI) / 180)),
  distanceMeters: Math.hypot(dNorthM, dEastM),
});
const markersAt = (azimuth: number, list = [at(1, 100, 0), at(2, 100, 30)]) =>
  computeOverlays({
    position: pos,
    nearby: list,
    azimuth,
    fovDeg: 60,
    maxDistance: 200,
    maxCount: 8,
    viewport: {width: 400, height: 800},
    band: {top: 100, bottom: 600},
  }).markers;

describe('createAngleAverager — 한 주기 방위 평균', () => {
  it('보통 값은 산술 평균과 같다', () => {
    const a = createAngleAverager();
    [10, 12, 14].forEach(v => a.add(v));
    expect(a.take()).toBeCloseTo(12, 6);
  });
  it('359°/1° 경계를 넘는 값은 0° 근처로 평균한다(180° 가 아니다)', () => {
    const a = createAngleAverager();
    [358, 359, 1, 2].forEach(v => a.add(v));
    const m = a.take()!;
    expect(Math.min(m, 360 - m)).toBeLessThan(1e-6);
  });
  it('take 후에는 비워진다 — 새 값이 없으면 null', () => {
    const a = createAngleAverager();
    a.add(90);
    expect(a.take()).toBeCloseTo(90, 6);
    expect(a.take()).toBeNull();
  });
  it('NaN 은 무시하고, 정반대 값이 상쇄되면 null', () => {
    const a = createAngleAverager();
    a.add(NaN);
    expect(a.take()).toBeNull();
    a.add(0);
    a.add(180);
    expect(a.take()).toBeNull();
  });
  it('나침반 떨림(±3°)의 평균은 순간값보다 실제 방위에 가깝다', () => {
    const a = createAngleAverager();
    const noisy = [3, -2, 1, -3, 2, -1].map(d => 45 + d);
    noisy.forEach(v => a.add(v));
    expect(Math.abs(a.take()! - 45)).toBeLessThan(0.5);
  });
});

describe('withExiting — 시야에서 빠진 라벨은 한 주기 동안 흐려지며 빠진다', () => {
  const shown = (ms: OverlayMarker[]): DisplayMarker[] => ms.map(m => ({...m, exiting: false}));

  it('이번 주기에 없는 라벨은 투명도 0 목표, exitPos 위치로 남는다', () => {
    const prev = shown(markersAt(0));
    const next = markersAt(0).filter(m => m.id === 1);
    const out = withExiting(prev, next, () => -999);
    const gone = out.find(m => m.id === 2)!;
    expect(gone).toMatchObject({exiting: true, opacity: 0, x: -999});
    expect(out.find(m => m.id === 1)!.exiting).toBe(false);
  });

  it('다음 주기에는 사라지는 중이던 라벨이 목록에서 빠진다', () => {
    const first = withExiting(shown(markersAt(0)), [], () => 0);
    expect(first).toHaveLength(2);
    expect(withExiting(first, [], () => 0)).toEqual([]);
  });

  it('사라지던 라벨이 다시 시야에 들어오면 보통 라벨로 돌아온다(같은 id → 같은 화면 요소)', () => {
    const fading = withExiting(shown(markersAt(0)), [], () => 0);
    const back = withExiting(fading, markersAt(0), () => 0);
    expect(back.map(m => [m.id, m.exiting])).toEqual([
      [1, false],
      [2, false],
    ]);
  });
});

describe('exitX — 빠지는 라벨이 미끄러질 위치', () => {
  it('오른쪽으로 돌아 시야 밖이 된 건물은 화면 왼쪽 밖으로 간다', () => {
    const m = markersAt(0)[0];
    const x = exitX(m, pos, 60, 60, 400);
    expect(x).toBeLessThan(0);
  });
  it('뒤쪽(180°)이어도 무한대가 아닌 유한한 값', () => {
    const m = markersAt(0)[0];
    expect(Number.isFinite(exitX(m, pos, 180, 60, 400))).toBe(true);
  });
  it('위치를 모르면 지금 x 그대로', () => {
    const m = markersAt(0)[0];
    expect(exitX(m, null, 90, 60, 400)).toBe(m.x);
  });
});

describe('projectX', () => {
  it('정면은 가운데, 시야 가장자리는 화면 끝', () => {
    expect(projectX(0, 60, 400)).toBeCloseTo(200, 6);
    expect(projectX(30, 60, 400)).toBeCloseTo(400, 6);
    expect(projectX(-30, 60, 400)).toBeCloseTo(0, 6);
  });
  it('computeOverlays 의 x 와 같다', () => {
    for (const m of markersAt(5)) {
      expect(m.x).toBeCloseTo(projectX(m.angle, 60, 400), 6);
    }
  });
});

describe('shouldMove — 미세 떨림 무시', () => {
  it(`${LABEL_DEADBAND_PX}px 미만 변화는 움직이지 않고, 이상이면 움직인다`, () => {
    expect(shouldMove({x: 100, y: 200}, {x: 101, y: 201})).toBe(false);
    expect(shouldMove({x: 100, y: 200}, {x: 100 + LABEL_DEADBAND_PX, y: 200})).toBe(true);
    expect(shouldMove({x: 100, y: 200}, {x: 100, y: 190})).toBe(true);
  });
  it('주기마다 방위가 1° 떨리면(약 6px) 라벨이 움직이지만, 평균으로 0.3° 이하면 그대로', () => {
    const px = (deg: number) => projectX(deg, 60, 400) - 200;
    expect(shouldMove({x: 0, y: 0}, {x: px(1), y: 0})).toBe(true);
    expect(shouldMove({x: 0, y: 0}, {x: px(0.3), y: 0})).toBe(false);
  });
});
