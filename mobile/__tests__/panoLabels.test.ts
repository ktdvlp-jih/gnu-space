import {buildPanoramaHtml, buildSetLabelsScript} from '../src/lib/panorama';

describe('거리뷰 안 라벨', () => {
  it('페이지 스크립트의 색 검사 정규식이 그대로 들어간다(템플릿 이스케이프 확인)', () => {
    const html = buildPanoramaHtml('abcd1234', 35.15, 128.09)!;
    expect(html).toContain('/^rgba?\\([0-9., ]+\\)$|^#[0-9a-fA-F]{3,8}$/');
    const m = /\/\^rgba\?.*?\$\//.exec(html)!;
    // eslint-disable-next-line no-new-func
    const re = new Function(`return ${m[0]}`)() as RegExp;
    expect(re.test('rgba(29,78,216,0.950)')).toBe(true);
    expect(re.test('#1d4ed8')).toBe(true);
    expect(re.test('red;background:url(x)')).toBe(false);
  });

  it('드래그 중 방위를 읽는 matrix3d 정규식이 괄호까지 그대로 들어간다', () => {
    const html = buildPanoramaHtml('abcd1234', 35.15, 128.09)!;
    const m = /\/matrix3d.*?\/\.exec/.exec(html)!;
    // eslint-disable-next-line no-new-func
    const re = new Function(`return ${m[0].replace(/\.exec$/, '')}`)() as RegExp;
    const v = re.exec('matrix3d(-1.663, -0.359, -1.051, 0, 0, 1.892, -0.647, 0, 1.111, -0.538, -1.574, 0, 1, 2, 3, 1)')![1].split(',').map(Number);
    expect(v).toHaveLength(16);
    expect((Math.atan2(v[8], v[0]) * 180) / Math.PI).toBeCloseTo(146.25, 1);
  });

  it('라벨 목록은 문자열 한 개로 감싸 보내 코드로 실행되지 않는다', () => {
    const s = buildSetLabelsScript({
      band: {top: 100, bottom: 500},
      maxCount: 8,
      items: [{id: 1, bearing: 10, name: '"); alert(1); ("', dist: '85m', distM: 85, t: 0.5, bg: '#1d4ed8', scale: 1, z: 900, pinned: false}],
    });
    const arg = /__setLabels\((".*")\); true;$/.exec(s)![1];
    const parsed = JSON.parse(JSON.parse(arg));
    expect(parsed.items[0].name).toBe('"); alert(1); ("');
  });
});

import {applyFovAdjust, panoramaHorizontalFov} from '../src/lib/fov';

describe('거리뷰 페이지 시야각(hHalf) — lib/fov.ts 와 같은 계산', () => {
  const html = buildPanoramaHtml('abcd1234', 35.15, 128.09)!;
  const src = /function hHalf\(fov\)\{[\s\S]*?\n\}/.exec(html)![0];
  // eslint-disable-next-line no-new-func
  const make = new Function('window', 'fovOpt', `${src}; return hHalf;`) as (
    w: {innerWidth: number; innerHeight: number},
    o: {longEdge: boolean; adjust: number},
  ) => (fov: unknown) => number;

  it.each([
    [100, 390, 700, true, 0],
    [100, 390, 700, false, 0],
    [20, 390, 700, true, 0],
    [60, 700, 390, true, 0],
    [100, 390, 700, true, 10],
    [100, 390, 700, true, -50],
    [90, 390, 700, false, 50],
  ])('fov %d, %dx%d, 긴 변=%s, 보정 %d', (fov, w, h, longEdge, adjust) => {
    const half = make({innerWidth: w, innerHeight: h}, {longEdge, adjust})(fov);
    const expected = applyFovAdjust(panoramaHorizontalFov(fov, {width: w, height: h}, longEdge), adjust) / 2;
    expect(half).toBeCloseTo(expected, 6);
  });

  it('fov 가 없으면(undefined) 거리뷰 초기값으로 계산한다', () => {
    const half = make({innerWidth: 390, innerHeight: 700}, {longEdge: true, adjust: 0})(undefined);
    expect(half).toBeCloseTo(panoramaHorizontalFov(NaN, {width: 390, height: 700}) / 2, 6);
  });

  it('라벨 목록에 실린 시야각 옵션을 페이지가 읽는다', () => {
    expect(html).toContain('if (data.fov) { fovOpt = {longEdge: data.fov.longEdge !== false, adjust: num(data.fov.adjust, 0)}; }');
    expect(html).toContain('var half = hHalf(pov.fov);');
    expect(html).not.toContain('(pov.fov || 100) / 2');
  });
});

import {bearingDegrees} from '../src/hooks/useSensors';
import {computeOverlays, distanceOpacity, edgeOpacity, projectX} from '../src/lib/arOverlay';
import type {NearbyBuilding} from '../src/types/building';

describe('거리뷰 페이지 라벨 선택 — 앱 computeOverlays 와 같은 규칙', () => {
  const html = buildPanoramaHtml('abcd1234', 35.15, 128.09)!;
  const fn = (name: string) => {
    const m = new RegExp(`function ${name}\\([^)]*\\)\\{(?:[^\\n]*\\}|[\\s\\S]*?\\n\\})`).exec(html);
    return m![0];
  };
  // eslint-disable-next-line no-new-func
  const page = new Function(
    `${fn('wrap180')}\n${fn('selectLabels')}\n${fn('labelOpacity')}\n${fn('projX')}\nreturn {selectLabels, labelOpacity, projX};`,
  )() as {
    selectLabels: (cs: unknown[], az: number, half: number, maxD: number, maxN: number, prev: Record<string, boolean>) => {c: {id: string}}[];
    labelOpacity: (u: number, t: number) => number;
    projX: (rel: number, w: number, tanHalf: number) => number;
  };

  const pos = {latitude: 35.1532, longitude: 128.0986};
  const at = (id: number, dNorthM: number, dEastM: number): NearbyBuilding => ({
    id,
    name: `b${id}`,
    college: null,
    latitude: pos.latitude + dNorthM / 110574,
    longitude: pos.longitude + dEastM / (111320 * Math.cos((35.1532 * Math.PI) / 180)),
    distanceMeters: Math.hypot(dNorthM, dEastM),
  });
  const atDelta = (id: number, deg: number, dist = 100) =>
    at(id, dist * Math.cos((deg * Math.PI) / 180), dist * Math.sin((deg * Math.PI) / 180));

  /** 같은 입력으로 앱과 페이지가 고르는 id(화면을 아주 넓게 둬 라벨이 겹쳐 배치에서 빠지는 일이 없게 한다 — 선택 규칙만 비교) */
  const both = (list: NearbyBuilding[], o: {azimuth?: number; prev?: readonly number[]; pinnedId?: number; maxCount?: number; maxDistance?: number} = {}) => {
    const azimuth = o.azimuth ?? 0;
    const maxDistance = o.maxDistance ?? 100;
    const maxCount = o.maxCount ?? 8;
    const app = computeOverlays({
      position: pos,
      nearby: list,
      azimuth,
      fovDeg: 60,
      maxDistance,
      maxCount,
      viewport: {width: 1e7, height: 4000},
      band: {top: 0, bottom: 4000},
      prevVisibleIds: new Set(o.prev ?? []),
      pinnedId: o.pinnedId ?? null,
    }).markers.map(m => String(m.id));
    const cands = list.map(b => ({
      id: String(b.id),
      bearing: bearingDegrees(pos.latitude, pos.longitude, b.latitude, b.longitude),
      distM: b.distanceMeters,
      pinned: b.id === o.pinnedId,
    }));
    const prev: Record<string, boolean> = {};
    (o.prev ?? []).forEach(id => (prev[String(id)] = true));
    const pageIds = page.selectLabels(cands, azimuth, 30, maxDistance, maxCount, prev).map(v => v.c.id);
    return {app, page: pageIds};
  };

  it.each([
    ['정면·좌우 경계·뒤쪽', [atDelta(1, 0), atDelta(2, 29), atDelta(3, -29), atDelta(4, 31), atDelta(5, 180)], {}],
    ['보이던 건물: 경계 +2° 유지, +5° 제거', [atDelta(6, 32), atDelta(7, -35)], {prev: [6, 7]}],
    ['보이던 건물: 거리 +15m 까지 유지', [atDelta(8, 0, 110), atDelta(9, 5, 110)], {prev: [8]}],
    ['시야 밖 잔류가 시야 안 건물의 자리를 뺏지 않는다', [atDelta(10, 32, 50), atDelta(11, 0, 90)], {prev: [10], maxCount: 1}],
    ['목적지는 거리 상한 밖이어도 시야 안이면 포함', [atDelta(12, 0, 400), atDelta(13, 3)], {pinnedId: 12}],
    ['목적지는 개수 상한에 밀리지 않는다', [atDelta(14, 0, 20), atDelta(15, 2, 30), atDelta(16, -2, 90)], {pinnedId: 16, maxCount: 2}],
    ['보이던 건물의 순위 보너스(10m)', [atDelta(17, 0, 95), atDelta(18, 1, 90)], {prev: [17], maxCount: 1}],
    ['0/360 경계', [atDelta(19, -4), atDelta(20, 4)], {azimuth: 358}],
  ] as const)('%s', (_name, list, o) => {
    const r = both([...list], o);
    expect(r.page).toEqual(r.app);
  });

  it('투명도: 가장자리 페이드 × 거리 투명도가 앱과 같다', () => {
    for (const [u, t] of [[0, 0], [0.5, 0.3], [0.85, 0.6], [0.95, 1], [1.05, 0.2]]) {
      expect(page.labelOpacity(u, t)).toBeCloseTo(edgeOpacity(u) * distanceOpacity(t), 9);
    }
  });

  it('가로 위치: 앱 projectX 와 같다', () => {
    const tanHalf = Math.tan((30 * Math.PI) / 180);
    for (const d of [-90, -30, -10, 0, 12, 30, 89]) {
      expect(page.projX(d, 400, tanHalf)).toBeCloseTo(projectX(d, 60, 400), 6);
    }
  });

  it('나타남·사라짐은 투명도만 CSS 로 부드럽게(위치는 즉시), 빠지는 라벨은 흐려지는 동안 방향을 따라간다', () => {
    expect(html).toContain('transition:opacity .25s linear');
    expect(html).not.toMatch(/transition:[^;}]*transform/);
    expect(html).toContain('now - e._hideAt < 400');
    expect(html).toContain('maxDist = Math.max(0, num(data.maxDist, 1e9));');
  });
});
