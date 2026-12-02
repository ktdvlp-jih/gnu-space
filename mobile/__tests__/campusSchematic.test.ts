import {collegeColor, layoutBuildings} from '../src/lib/campusSchematic';

describe('layoutBuildings', () => {
  it('좌표가 없으면 빈 배치', () => {
    expect(layoutBuildings([], 1000).placed).toHaveLength(0);
  });

  it('북쪽이 위(y 작음), 동쪽이 오른쪽(x 큼)이고 뷰박스 안에 들어온다', () => {
    const items = [
      {latitude: 35.159, longitude: 128.092},
      {latitude: 35.1505, longitude: 128.1044},
    ];
    const l = layoutBuildings(items, 1000, 40);
    const [nw, se] = l.placed;
    expect(nw.y).toBeLessThan(se.y);
    expect(nw.x).toBeLessThan(se.x);
    for (const p of l.placed) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(l.width);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(l.height);
    }
  });

  it('위도에 따른 경도 축소(cos)를 반영해 가로·세로 비율이 실제와 비슷하다', () => {
    // 위도 35° 에서 경도 0.01° ≈ 911m, 위도 0.01° ≈ 1106m
    const l = layoutBuildings(
      [
        {latitude: 35, longitude: 128},
        {latitude: 35.01, longitude: 128.01},
      ],
      1000,
      0,
      5000,
    );
    const [a, b] = l.placed;
    const ratio = Math.abs(b.x - a.x) / Math.abs(b.y - a.y);
    expect(ratio).toBeGreaterThan(0.78);
    expect(ratio).toBeLessThan(0.87);
  });

  it('NaN 좌표는 건너뛰고, 한 점만 있어도 깨지지 않는다', () => {
    const l = layoutBuildings([{latitude: NaN, longitude: 1}, {latitude: 35, longitude: 128}], 1000);
    expect(l.placed).toHaveLength(1);
    expect(Number.isFinite(l.placed[0].x)).toBe(true);
  });
});

describe('collegeColor', () => {
  it('알려진 단과대는 고유 색, 모르면 기본 색', () => {
    expect(collegeColor('공과대학')).not.toBe(collegeColor('농생명대학'));
    expect(collegeColor(null)).toBe(collegeColor('없는대학'));
  });
});

import {makeProjector, matchFootprints, pointInPolygon, polylinesToPath} from '../src/lib/campusSchematic';

describe('지도 배경 도우미', () => {
  const square: [number, number][] = [[35, 128], [35, 128.001], [35.001, 128.001], [35.001, 128], [35, 128]];

  it('pointInPolygon: 안/밖', () => {
    expect(pointInPolygon(35.0005, 128.0005, square)).toBe(true);
    expect(pointInPolygon(35.002, 128.0005, square)).toBe(false);
  });

  it('matchFootprints: 포함 우선, 없으면 가까운 외곽(35m 이내), 한 외곽은 한 건물만', () => {
    const far: [number, number][] = [[35.01, 128.01], [35.01, 128.0101], [35.0101, 128.0101], [35.0101, 128.01], [35.01, 128.01]];
    const m = matchFootprints(
      [
        {id: 1, latitude: 35.0005, longitude: 128.0005}, // 안
        {id: 2, latitude: 35.00105, longitude: 128.0005}, // 밖 ~6m
        {id: 3, latitude: 35.0101, longitude: 128.0105}, // far 의 안쪽이 아님(경도 128.0105 > 128.0101) → 근처 ~45m 초과
      ],
      [square, far],
    );
    expect(m.get(1)).toBe(0);
    expect(m.has(2)).toBe(false); // 외곽 0 은 이미 1번이 차지
    expect(m.has(3)).toBe(false);
  });

  it('makeProjector: 핀과 배경이 같은 투영을 쓴다(북쪽이 위)', () => {
    const p = makeProjector([{latitude: 35, longitude: 128}, {latitude: 35.01, longitude: 128.01}], 1000, 0, 5000)!;
    const a = p.project(35.01, 128);
    const b = p.project(35, 128.01);
    expect(a.y).toBeLessThan(b.y);
    expect(a.x).toBeLessThan(b.x);
    expect(makeProjector([], 1000)).toBeNull();
  });

  it('polylinesToPath: M/L 로 잇고 close 면 Z', () => {
    const proj = {width: 10, height: 10, project: (la: number, lo: number) => ({x: lo, y: la})};
    expect(polylinesToPath([[[1, 2], [3, 4]]], proj.project)).toBe('M2.0 1.0L4.0 3.0');
    expect(polylinesToPath([[[1, 2], [3, 4]]], proj.project, true)).toBe('M2.0 1.0L4.0 3.0Z');
  });
});
