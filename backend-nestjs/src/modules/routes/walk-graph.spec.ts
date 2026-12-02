import { buildWalkGraph, findRoute, metersBetween, snapToGraph, WalkData } from './walk-graph';

const D = 0.001; // 위도 0.001° ≈ 111m
const P = (i: number, j: number) => [35 + i * D, 128 + j * D];
const at = (i: number, j: number) => ({ latitude: 35 + i * D, longitude: 128 + j * D });

/**
 *  (1,0) ---- (1,1) ---- (1,2)
 *    |                     |
 *  (0,0) ==계단(직선)==== (0,2)        (5,5)-(5,6) 은 끊어진 조각
 */
const data = (steps: boolean): WalkData => ({
  attribution: 'test',
  lines: [
    { steps: false, pts: [P(0, 0), P(1, 0), P(1, 1), P(1, 2), P(0, 2)] },
    { steps, pts: [P(0, 0), P(0, 2)] },
    { steps: false, pts: [P(5, 5), P(5, 6)] },
  ],
});

describe('buildWalkGraph', () => {
  it('좌표를 공유하는 선을 잇고 가장 큰 성분만 남긴다', () => {
    const g = buildWalkGraph(data(false));
    expect(g.edges).toHaveLength(5);
  });

  it('빈 데이터는 빈 그래프이고 경로는 null', () => {
    const g = buildWalkGraph({ attribution: '', lines: [] });
    expect(g.edges).toHaveLength(0);
    expect(snapToGraph(g, at(0, 0))).toBeNull();
    expect(findRoute(g, at(0, 0), at(1, 1))).toBeNull();
  });
});

describe('snapToGraph', () => {
  it('선분 중간으로 투영한다(꼭짓점이 아니어도)', () => {
    const s = snapToGraph(buildWalkGraph(data(false)), at(-0.1, 1))!;
    expect(s.t).toBeCloseTo(0.5, 2);
    expect(s.distance).toBeCloseTo(0.1 * D * 110574, 0);
  });

  it('끊어진 조각 근처에서도 큰 성분에 붙는다', () => {
    const s = snapToGraph(buildWalkGraph(data(false)), at(5, 5))!;
    expect(s.distance).toBeGreaterThan(300);
  });
});

describe('findRoute', () => {
  it('짧은 길(직선)을 고르고 계단 여부를 알린다', () => {
    const r = findRoute(buildWalkGraph(data(true)), at(0, 0), at(0, 2))!;
    expect(r.distanceMeters).toBeCloseTo(metersBetween(at(0, 0), at(0, 2)), 0);
    expect(r.includesSteps).toBe(true);
    expect(r.points).toEqual([at(0, 0), at(0, 2)]);
  });

  it('돌아가는 길의 꼭짓점을 순서대로 돌려준다', () => {
    const g = buildWalkGraph({ attribution: '', lines: [data(false).lines[0]] });
    const r = findRoute(g, at(0, 0), at(0, 2))!;
    expect(r.points).toEqual([at(0, 0), at(1, 0), at(1, 1), at(1, 2), at(0, 2)]);
    expect(r.includesSteps).toBe(false);
  });

  it('같은 간선 위의 두 점은 간선을 따라 바로 간다(역방향 포함)', () => {
    const g = buildWalkGraph(data(false));
    const r = findRoute(g, at(0, 1.5), at(0, 0.5))!;
    expect(r.distanceMeters).toBeCloseTo(metersBetween(at(0, 0.5), at(0, 1.5)), 0);
    expect(r.points).toEqual([at(0, 1.5), at(0, 0.5)]);
  });

  it('접근 구간 거리를 전체 거리에 포함하고 시작·끝 좌표를 유지한다', () => {
    const g = buildWalkGraph(data(false));
    const from = at(-0.2, 0.5);
    const to = at(1.2, 1.5);
    const r = findRoute(g, from, to)!;
    expect(r.points[0]).toEqual(from);
    expect(r.points[r.points.length - 1]).toEqual(to);
    expect(r.startAccessMeters).toBeCloseTo(0.2 * D * 110574, 0);
    expect(r.endAccessMeters).toBeCloseTo(0.2 * D * 110574, 0);
    expect(r.distanceMeters).toBeGreaterThan(r.startAccessMeters + r.endAccessMeters);
    let sum = 0;
    for (let i = 1; i < r.points.length; i++) sum += metersBetween(r.points[i - 1], r.points[i]);
    expect(r.distanceMeters).toBeCloseTo(sum, 0);
  });
});
