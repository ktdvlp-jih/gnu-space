import {smoothAzimuth} from '../src/lib/arHeading';
import {
  assignRows,
  computeOverlays,
  distanceOpacity,
  edgeOpacity,
  FAR_OPACITY,
  estimateLabelWidth,
  HYST_DEG,
  MIN_SCALE,
  signedDelta,
  type OverlayOptions,
} from '../src/lib/arOverlay';
import type {NearbyBuilding} from '../src/types/building';

const pos = {latitude: 35.1532, longitude: 128.0986};
// 위도 0.0001° ≈ 11.06m, 경도 0.0001° ≈ 9.03m (35°N)
const at = (id: number, name: string, dNorthM: number, dEastM: number): NearbyBuilding => ({
  id,
  name,
  college: null,
  latitude: pos.latitude + dNorthM / 110574,
  longitude: pos.longitude + dEastM / (111320 * Math.cos((35.1532 * Math.PI) / 180)),
  distanceMeters: Math.hypot(dNorthM, dEastM),
});

const base = (over: Partial<OverlayOptions> = {}): OverlayOptions => ({
  position: pos,
  nearby: [],
  azimuth: 0,
  fovDeg: 60,
  maxDistance: 250,
  maxCount: 8,
  viewport: {width: 400, height: 800},
  band: {top: 100, bottom: 600},
  ...over,
});

const ids = (o: Partial<OverlayOptions>) => computeOverlays(base(o)).markers.map(m => m.id).sort();

describe('signedDelta', () => {
  it('0/360 경계를 짧은 쪽으로 계산한다', () => {
    expect(signedDelta(2, 358)).toBeCloseTo(4);
    expect(signedDelta(358, 2)).toBeCloseTo(-4);
    expect(signedDelta(180, 0)).toBeCloseTo(-180);
    expect(signedDelta(90, 90)).toBeCloseTo(0);
  });
});

describe('computeOverlays', () => {
  const north = at(1, '북쪽', 100, 0);
  const east = at(2, '동쪽', 0, 100);
  const behind = at(3, '뒤쪽', -100, 0);
  const far = at(4, '먼곳', 300, 0);

  it('위치·목록이 없으면 빈 결과', () => {
    expect(computeOverlays(base({position: null, nearby: [north]})).markers).toEqual([]);
    expect(computeOverlays(base({nearby: undefined})).markers).toEqual([]);
  });

  it('시야각 밖(뒤쪽·옆쪽)과 거리 상한 밖 건물은 나오지 않는다 — 화면 가장자리로 clamp 하지 않는다', () => {
    expect(ids({nearby: [north, east, behind, far]})).toEqual([1]);
  });

  it('정면 건물은 가운데, FOV 를 넓히면 옆 건물이 보이고 오른쪽에 놓인다', () => {
    // 동쪽 건물은 정면에서 약 31° 벗어나 FOV 60°(±30°) 밖이고, FOV 160°에서는 안
    const side = at(2, '동쪽', 100, 60);
    expect(ids({nearby: [side]})).toEqual([]);
    const r = computeOverlays(base({nearby: [north, side], fovDeg: 160}));
    const n = r.markers.find(m => m.id === 1)!;
    const e = r.markers.find(m => m.id === 2)!;
    expect(Math.abs(n.x - 200)).toBeLessThan(1);
    expect(e.x).toBeGreaterThan(n.x);
  });

  it('동쪽(90°)을 보면 동쪽 건물이 가운데로 온다', () => {
    const m = computeOverlays(base({nearby: [east], azimuth: 90})).markers[0];
    expect(Math.abs(m.x - 200)).toBeLessThan(1);
  });

  it('0/360 경계: 방위 358° 에서 방위 2° 건물은 +4° 로 보인다', () => {
    const b = at(5, '경계', 100, 100 * Math.tan((2 * Math.PI) / 180));
    const m = computeOverlays(base({nearby: [b], azimuth: 358})).markers[0];
    expect(m).toBeDefined();
    expect(m.x).toBeGreaterThan(200);
  });

  it('tan 투영: 시야 가장자리(Δθ = FOV/2)에서 x 가 화면 끝에 닿는다', () => {
    const edge = at(6, '가장자리', 100, 100 * Math.tan((30 * Math.PI) / 180) - 0.01);
    const m = computeOverlays(base({nearby: [edge]})).markers[0];
    expect(m.x).toBeGreaterThan(395);
    expect(m.x).toBeLessThanOrEqual(401);
    expect(m.opacity).toBeLessThan(0.05);
  });

  it('원근: 가까울수록 크고(scale 1), 멀수록 작아지며(≥ MIN_SCALE) z 가 낮다', () => {
    const near = at(7, 'A', 20, 0);
    const mid = at(8, 'B', 240, 0);
    const r = computeOverlays(base({nearby: [near, mid]}));
    const a = r.markers.find(m => m.id === 7)!;
    const b = r.markers.find(m => m.id === 8)!;
    expect(a.scale).toBeGreaterThan(b.scale);
    expect(b.scale).toBeGreaterThanOrEqual(MIN_SCALE);
    expect(a.zIndex).toBeGreaterThan(b.zIndex);
    // 가까운 건물이 아래(y 큼)
    expect(a.y).toBeGreaterThan(b.y);
  });

  it('개수 상한: 가까운 순으로 maxCount 개만', () => {
    const list = [10, 20, 30, 40, 50].map((d, i) => at(100 + i, `건물${i}`, d, 0));
    expect(ids({nearby: list, maxCount: 3})).toEqual([100, 101, 102]);
  });

  it('겹침: 같은 방향·비슷한 거리의 라벨은 위로 올려 AABB 가 겹치지 않는다', () => {
    const a = at(11, '교육정보전산원', 100, 0);
    const b = at(12, '교육문화센터', 104, 1);
    const ms = computeOverlays(base({nearby: [a, b]})).markers;
    expect(ms).toHaveLength(2);
    const [p, q] = ms;
    const ov = Math.abs(p.y - q.y) < p.height * Math.min(p.scale, q.scale) && Math.abs(p.x - q.x) < (p.width + q.width) / 2 * 0.8;
    expect(ov).toBe(false);
  });

  it('세로 구간이 좁아 자리가 없으면 먼 건물부터 버린다', () => {
    const list = [20, 22, 24, 26].map((d, i) => at(200 + i, `건물${i}`, d, 0));
    const r = computeOverlays(base({nearby: list, band: {top: 540, bottom: 600}}));
    expect(r.markers.length).toBeLessThan(4);
    expect(r.markers[0].id).toBe(200);
  });
});

describe('히스테리시스', () => {
  // 시야 경계(Δθ = 30°) 바로 밖 +2° 와 +5° 지점의 건물
  const atDelta = (deg: number) => at(20, '경계', 100, 100 * Math.tan((deg * Math.PI) / 180));
  it('보이던 건물은 경계 +2° 에서 유지되고 +5° 에서 제거된다', () => {
    const prev = new Set([20]);
    expect(ids({nearby: [atDelta(32)], prevVisibleIds: prev})).toEqual([20]);
    expect(ids({nearby: [atDelta(30 + HYST_DEG + 1)], prevVisibleIds: prev})).toEqual([]);
  });
  it('보이지 않던 건물은 경계 밖에서 나타나지 않는다(진입은 엄격)', () => {
    expect(ids({nearby: [atDelta(32)], prevVisibleIds: new Set()})).toEqual([]);
  });
  it('거리 상한도 +15m 까지 유지된다', () => {
    const b = at(21, '거리경계', 255, 0);
    expect(ids({nearby: [b], prevVisibleIds: new Set([21])})).toEqual([21]);
    expect(ids({nearby: [b], prevVisibleIds: new Set()})).toEqual([]);
  });
  it('개수 상한에서 보이던 건물이 근소한 거리 차로 밀려나지 않는다', () => {
    const shown = at(30, '기존', 105, 0);
    const rival = at(31, '신규', 100, 0);
    expect(ids({nearby: [shown, rival], maxCount: 1, prevVisibleIds: new Set([30])})).toEqual([30]);
    expect(ids({nearby: [shown, rival], maxCount: 1})).toEqual([31]);
  });
});

describe('목적지(pin)', () => {
  it('개수 상한에 밀려도 시야 안 목적지는 포함된다', () => {
    const list = [10, 20, 30].map((d, i) => at(300 + i, `건물${i}`, d, 0));
    const target = at(399, '목적지', 200, 0);
    expect(ids({nearby: [...list, target], maxCount: 3, pinnedId: 399})).toContain(399);
  });
  it('시야 밖 목적지는 라벨 대신 가장자리 안내(좌/우)로 알린다', () => {
    const target = at(400, '목적지', 0, 100);
    const r = computeOverlays(base({nearby: [target], pinnedId: 400}));
    expect(r.markers).toHaveLength(0);
    expect(r.pinnedEdge).toMatchObject({id: 400, side: 'right'});
    const west = at(401, '서쪽', 0, -100);
    expect(computeOverlays(base({nearby: [west], pinnedId: 401})).pinnedEdge?.side).toBe('left');
  });
  it('시야 안이면 pinnedEdge 는 없다', () => {
    const t = at(402, '정면', 100, 0);
    expect(computeOverlays(base({nearby: [t], pinnedId: 402})).pinnedEdge).toBeNull();
  });
});

describe('보조 함수', () => {
  it('edgeOpacity: 80% 까지 1, 가장자리에서 0', () => {
    expect(edgeOpacity(0.5)).toBe(1);
    expect(edgeOpacity(0.8)).toBe(1);
    expect(edgeOpacity(0.9)).toBeCloseTo(0.5);
    expect(edgeOpacity(1)).toBeCloseTo(0);
    expect(edgeOpacity(1.1)).toBe(0);
  });
  it('estimateLabelWidth: 긴 한글 이름이 더 넓고 최소 폭이 있다', () => {
    expect(estimateLabelWidth('교육정보전산원')).toBeGreaterThan(estimateLabelWidth('도서관'));
    expect(estimateLabelWidth('A')).toBe(80);
  });
  it('smoothAzimuth: 359°→1° 경계에서 최단 호로 보간한다', () => {
    expect(smoothAzimuth(null, 123)).toBe(123);
    const v = smoothAzimuth(359, 1, 0.5);
    expect(v === 0 || v > 359.9 || v < 0.1).toBe(true);
    expect(smoothAzimuth(10, 10)).toBeCloseTo(10);
  });
});

import {distanceBackground, distanceCurve} from '../src/components/ArOverlay';

describe('거리 연속 색(방식 C)', () => {
  const parse = (c: string) => c.match(/[\d.]+/g)!.map(Number);

  it('t 가 마커에 담긴다(가까움 0 → 상한 1)', () => {
    const r = computeOverlays(base({nearby: [at(1, 'A', 0.1, 0), at(2, 'B', 250, 0)], maxDistance: 250}));
    expect(r.markers.find(m => m.id === 1)!.t).toBeLessThan(0.01);
    expect(r.markers.find(m => m.id === 2)!.t).toBeCloseTo(1, 1);
  });

  it('거리가 늘수록 R·G 는 늘고(연해짐) 알파는 줄며, 끊김 없이 이어진다', () => {
    let prev = parse(distanceBackground(0));
    let maxStep = 0;
    for (let i = 1; i <= 100; i++) {
      const cur = parse(distanceBackground(i / 100));
      expect(cur[0]).toBeGreaterThanOrEqual(prev[0]);
      expect(cur[1]).toBeGreaterThanOrEqual(prev[1]);
      expect(cur[3]).toBeLessThanOrEqual(prev[3]);
      maxStep = Math.max(maxStep, Math.abs(cur[1] - prev[1]));
      prev = cur;
    }
    expect(maxStep).toBeLessThanOrEqual(3); // 1% 거리 변화에 색이 3 이상 튀지 않는다
  });

  it('양 끝 색과 범위 밖 t 는 끝값으로 고정된다', () => {
    expect(distanceBackground(0)).toBe('rgba(29,78,216,0.950)');
    expect(distanceBackground(1)).toBe('rgba(58,120,201,0.850)');
    expect(distanceBackground(5)).toBe(distanceBackground(1));
    expect(distanceBackground(-1)).toBe(distanceBackground(0));
  });

  it('곡선은 가까운 쪽 변화를 더 키운다(t^0.7)', () => {
    expect(distanceCurve(0.25)).toBeGreaterThan(0.25);
    expect(distanceCurve(0)).toBe(0);
    expect(distanceCurve(1)).toBe(1);
  });
});

describe('시야각 컷 — 정면·좌우 경계·뒤쪽·0/360', () => {
  // FOV 60°(±30°), 거리 100m 지점에서 Δθ 만큼 벗어난 건물(음수 = 왼쪽)
  const atDelta = (id: number, deg: number) => at(id, `d${deg}`, 100, 100 * Math.tan((deg * Math.PI) / 180));

  it('정면 건물은 화면 가운데, 투명도는 거리 투명도만 적용된다', () => {
    const m = computeOverlays(base({nearby: [atDelta(500, 0)]})).markers[0];
    expect(m.x).toBeCloseTo(200, 0);
    expect(m.opacity).toBeCloseTo(distanceOpacity(m.t), 5);
  });

  it('왼쪽 경계: −29.5° 는 왼쪽 끝 근처에 희미하게, −30.5° 는 표시하지 않는다(clamp 없음)', () => {
    const m = computeOverlays(base({nearby: [atDelta(501, -29.5)]})).markers[0];
    expect(m.x).toBeLessThan(10);
    expect(m.x).toBeGreaterThanOrEqual(0);
    expect(m.opacity).toBeLessThan(0.2);
    expect(ids({nearby: [atDelta(502, -30.5)]})).toEqual([]);
  });

  it('가장자리 페이드: |Δθ|/(FOV/2) 0.8~1.0 구간에서 선형으로 줄어든다', () => {
    const o = (deg: number) => computeOverlays(base({nearby: [atDelta(503, deg)]})).markers[0];
    const inner = o(20); // u = 0.67 → 페이드 없음
    const mid = o(27); // u = 0.9 → 약 0.5
    expect(inner.opacity).toBeCloseTo(distanceOpacity(inner.t), 5);
    expect(mid.opacity / distanceOpacity(mid.t)).toBeCloseTo(0.5, 1);
  });

  it('180° 뒤쪽 건물은 FOV 를 최대로 넓혀도 나오지 않고, 뒤로 돌면 가운데에 온다', () => {
    const back = at(504, '뒤', -100, 0);
    expect(ids({nearby: [back], fovDeg: 160})).toEqual([]);
    const m = computeOverlays(base({nearby: [back], azimuth: 180})).markers[0];
    expect(m.x).toBeCloseTo(200, 0);
  });

  it('0/360 경계: 방위 2° 에서 방위 358° 건물은 왼쪽(−4°)에 보인다', () => {
    const b = at(505, '경계', 100, -100 * Math.tan((2 * Math.PI) / 180));
    const m = computeOverlays(base({nearby: [b], azimuth: 2})).markers[0];
    expect(m).toBeDefined();
    expect(m.x).toBeLessThan(200);
    expect(m.angle).toBeCloseTo(-4, 1);
  });

  it('왼쪽 경계 히스테리시스: 보이던 건물은 −32° 에서 유지, −35° 에서 제거', () => {
    const prev = new Set([506]);
    expect(ids({nearby: [atDelta(506, -32)], prevVisibleIds: prev})).toEqual([506]);
    expect(ids({nearby: [atDelta(506, -(30 + HYST_DEG + 1))], prevVisibleIds: prev})).toEqual([]);
  });

  it('히스테리시스로 시야 밖에 남은(투명한) 건물은 시야 안 건물의 개수 자리를 빼앗지 않는다', () => {
    const lingering = atDelta(507, 32); // 약 118m, 시야 밖이지만 직전에 보였음
    const inView = at(508, '시야안', 200, 0); // 더 멀지만 시야 안
    const r = computeOverlays(base({nearby: [lingering, inView], maxCount: 1, prevVisibleIds: new Set([507])}));
    expect(r.markers.map(m => m.id)).toEqual([508]);
  });
});

describe('목적지 거리 상한 예외', () => {
  it('거리 상한(250m) 밖 목적지도 시야 안이면 라벨로 보인다', () => {
    const target = at(600, '먼 목적지', 400, 0);
    expect(ids({nearby: [target]})).toEqual([]);
    const r = computeOverlays(base({nearby: [target], pinnedId: 600}));
    expect(r.markers.map(m => m.id)).toEqual([600]);
    expect(r.markers[0].t).toBe(1);
    expect(r.markers[0].zIndex).toBe(2000);
    expect(r.pinnedEdge).toBeNull();
  });
  it('거리 상한 밖 목적지가 시야 밖이면 가장자리 안내만', () => {
    const r = computeOverlays(base({nearby: [at(601, '먼 목적지', 0, -400)], pinnedId: 601}));
    expect(r.markers).toHaveLength(0);
    expect(r.pinnedEdge?.side).toBe('left');
  });
});

describe('visibleIds', () => {
  it('구간이 좁아 배치되지 못한 건물은 다음 프레임 히스테리시스 대상에 넣지 않는다', () => {
    const list = [20, 22, 24, 26].map((d, i) => at(700 + i, `건물${i}`, d, 0));
    const r = computeOverlays(base({nearby: list, band: {top: 540, bottom: 600}}));
    expect([...r.visibleIds].sort()).toEqual(r.markers.map(m => m.id).sort());
    expect(r.visibleIds.size).toBeLessThan(4);
  });
});

describe('distanceOpacity', () => {
  it('가까움 1 → 상한 FAR_OPACITY, 범위 밖 t 는 고정', () => {
    expect(distanceOpacity(0)).toBe(1);
    expect(distanceOpacity(1)).toBeCloseTo(FAR_OPACITY);
    expect(distanceOpacity(-1)).toBe(1);
    expect(distanceOpacity(2)).toBeCloseTo(FAR_OPACITY);
    expect(distanceOpacity(0.5)).toBeGreaterThan(distanceOpacity(0.6));
  });
});

describe('assignRows', () => {
  const band = {top: 100, bottom: 600};
  it('가까울수록(t 작을수록) 아래, 멀수록 위', () => {
    const [near, far] = assignRows(
      [
        {x: 100, sw: 80, sh: 40, t: 0},
        {x: 300, sw: 80, sh: 40, t: 1},
      ],
      band,
    );
    expect(near).toBe(560);
    expect(far).toBe(100);
  });
  it('겹치면 뒤의 라벨을 한 칸(높이+간격) 위로 올린다 — 입력 순서가 우선순위', () => {
    const [a, b] = assignRows(
      [
        {x: 200, sw: 100, sh: 40, t: 0},
        {x: 210, sw: 100, sh: 40, t: 0},
      ],
      band,
    );
    expect(a).toBe(560);
    expect(b).toBe(560 - 40 - 6);
  });
  it('겹치지 않으면(가로로 떨어지면) 같은 높이에 둔다', () => {
    const [a, b] = assignRows(
      [
        {x: 50, sw: 80, sh: 40, t: 0},
        {x: 300, sw: 80, sh: 40, t: 0},
      ],
      band,
    );
    expect(a).toBe(b);
  });
  it('구간 위로 넘치면 null(버림)', () => {
    const tight = {top: 500, bottom: 600};
    const rows = assignRows([0, 1, 2].map(() => ({x: 200, sw: 100, sh: 40, t: 0})), tight);
    expect(rows[0]).toBe(560);
    expect(rows[1]).toBe(514);
    expect(rows[2]).toBeNull();
  });
});
