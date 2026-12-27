import {ARRIVE_METERS, guide, INSTRUCTION_TEXT} from '../src/lib/routeGuide';

// 위도 0.001° ≈ 111m. 북쪽으로 222m 갔다가 동쪽으로 꺾는 경로
const D = 0.001;
const P = (n: number, e: number) => ({latitude: 35 + n * D, longitude: 128 + e * D});
const route = [P(0, 0), P(2, 0), P(2, 2)];

describe('guide', () => {
  it('점이 2개 미만이면 null', () => {
    expect(guide([P(0, 0)], P(0, 0), 0)).toBeNull();
  });

  it('북쪽을 보고 출발하면 직진, 남은 거리는 경로 전체', () => {
    const g = guide(route, P(0, 0), 0)!;
    expect(g.instruction).toBe('straight');
    expect(Math.abs(g.relativeAngle)).toBeLessThan(2);
    expect(g.remainingMeters).toBeGreaterThan(400);
  });

  it('동쪽을 보면 왼쪽으로, 서쪽을 보면 오른쪽으로, 남쪽을 보면 뒤로', () => {
    expect(guide(route, P(0, 0), 90)!.instruction).toBe('left');
    expect(guide(route, P(0, 0), 270)!.instruction).toBe('right');
    expect(guide(route, P(0, 0), 180)!.instruction).toBe('back');
  });

  it('모퉁이 근처에서는 다음 구간(동쪽)을 향한다', () => {
    const g = guide(route, P(1.95, 0), 0)!;
    expect(g.relativeAngle).toBeGreaterThan(25);
  });

  it('진행하면 남은 거리가 줄고, 경로에서 벗어난 거리를 알려준다', () => {
    const a = guide(route, P(0.5, 0), 0)!;
    const b = guide(route, P(1.5, 0), 0)!;
    expect(b.remainingMeters).toBeLessThan(a.remainingMeters - 100);
    const off = guide(route, P(1, 0.5), 0)!;
    expect(off.offRouteMeters).toBeGreaterThan(40);
  });

  it(`목적지 ${ARRIVE_METERS}m 안이면 도착`, () => {
    const g = guide(route, P(2, 1.95), 0)!;
    expect(g.instruction).toBe('arrived');
    expect(INSTRUCTION_TEXT[g.instruction]).toBe('도착');
  });
});

import {findTurns, NEAR_TURN_METERS, REJOIN_METERS, routeMetrics, TURN_DEG} from '../src/lib/routeGuide';
import {projectRoutePath} from '../src/lib/routePath';

// 1m 단위로 쓰기 쉬운 지역 좌표(북 n m, 동 e m)
const M = (n: number, e: number) => ({latitude: 35 + n / 110574, longitude: 128 + e / (111320 * Math.cos((35 * Math.PI) / 180))});
// 북쪽 100m → 동쪽 80m (모퉁이 하나, 오른쪽)
const L = [M(0, 0), M(100, 0), M(100, 80)];

describe('꺾이는 지점(findTurns)', () => {
  it('모퉁이 하나: 100m 지점에서 오른쪽', () => {
    const t = findTurns(routeMetrics(L));
    expect(t).toHaveLength(1);
    expect(t[0].direction).toBe('right');
    expect(Math.abs(t[0].along - 100)).toBeLessThan(1); // 테스트 좌표 변환(110574m/°)과 하버사인 차이
    expect(Math.abs(t[0].angle - 90)).toBeLessThan(3);
  });

  it(`보행로 데이터의 잔 굴곡(±${TURN_DEG}° 미만)은 꺾임이 아니다`, () => {
    const wiggle = [M(0, 0), M(10, 1.5), M(20, 0), M(30, 1.5), M(40, 0), M(50, 1.5), M(60, 0)];
    expect(findTurns(routeMetrics(wiggle))).toHaveLength(0);
  });

  it('짧은 점들로 이어진 굽은 길은 하나의 꺾임으로 합친다', () => {
    // 북쪽 50m 후 반경 5m 로 돌아 동쪽 50m
    const arc = [M(0, 0), M(50, 0), M(53.5, 1.5), M(55, 5), M(55, 55)];
    const t = findTurns(routeMetrics(arc));
    expect(t).toHaveLength(1);
    expect(t[0].direction).toBe('right');
  });

  it('왼쪽·되돌아서', () => {
    expect(findTurns(routeMetrics([M(0, 0), M(50, 0), M(50, -50)]))[0].direction).toBe('left');
    expect(findTurns(routeMetrics([M(0, 0), M(50, 0), M(20, 1)]))[0].direction).toBe('uturn');
  });
});

describe('길 위 안내 — 모퉁이를 가로지르지 않는다', () => {
  it('모퉁이 12m 전: 앞 내다보기가 모퉁이에서 멈춰 아직 북쪽(길 방향) — 대각선(잔디)으로 가리키지 않는다', () => {
    const g = guide(L, M(88, 0), 0)!;
    expect(Math.abs(g.relativeAngle)).toBeLessThan(1);
    expect(g.instruction).toBe('straight');
    expect(g.nextTurn).toEqual({distanceMeters: expect.closeTo(12, 0), direction: 'right'});
  });

  it(`모퉁이 ${NEAR_TURN_METERS}m 안: 꺾인 뒤 길 방향(동쪽)을 가리킨다`, () => {
    const g = guide(L, M(95, 0), 0)!;
    expect(g.relativeAngle).toBeGreaterThan(85);
    expect(g.nextTurn!.direction).toBe('right');
  });

  it('모퉁이를 지나면 다음 꺾임이 없고 동쪽 길을 따라간다', () => {
    const g = guide(L, M(100, 20), 90)!;
    expect(g.nextTurn).toBeNull();
    expect(Math.abs(g.relativeAngle)).toBeLessThan(1);
  });

  it('GPS 가 길 옆으로 5m 틀려도 방향은 길과 나란하다(길 위 투영점 기준)', () => {
    const g = guide(L, M(40, 5), 0)!;
    expect(g.rejoining).toBe(false);
    expect(Math.abs(g.relativeAngle)).toBeLessThan(1);
  });

  it(`길에서 ${REJOIN_METERS}m 넘게 벗어나면 "경로로 이동" — 가까운 길 쪽을 가리킨다`, () => {
    const g = guide(L, M(40, 30), 0)!;
    expect(g.rejoining).toBe(true);
    expect(g.relativeAngle).toBeLessThan(-60); // 서쪽(왼쪽)의 길로
  });
});

describe('경로 선 화면 투영(projectRoutePath)', () => {
  const base = {points: L, here: M(0, 0), azimuth: 0, fovDeg: 60, viewport: {width: 400, height: 800}};
  const xs = (ls: {x: number; y: number}[][]) => ls.flat().map(p => p.x);
  const ys = (ls: {x: number; y: number}[][]) => ls.flat().map(p => p.y);

  it('길 방향을 보면 선이 화면 가운데에서 위(먼 곳)로 뻗는다', () => {
    const ls = projectRoutePath(base);
    expect(ls.length).toBeGreaterThan(0);
    const first = ls[0];
    expect(Math.abs(first[0].x - 200)).toBeLessThan(1);
    expect(first[first.length - 1].y).toBeLessThan(first[0].y); // 멀수록 위
    expect(Math.max(...ys(ls))).toBeLessThanOrEqual(800 + 200); // 발밑 근처는 화면 아래쪽
  });

  it('동쪽을 보면 북쪽 길은 화면 왼쪽 밖, 뒤로 돌면 그리지 않는다', () => {
    const east = projectRoutePath({...base, azimuth: 60});
    expect(Math.max(...xs(east))).toBeLessThan(200);
    expect(projectRoutePath({...base, azimuth: 180})).toEqual([]);
  });

  it('위를 보면(pitch +) 같은 길이 화면 아래쪽으로 내려간다', () => {
    const level = ys(projectRoutePath(base));
    const up = ys(projectRoutePath({...base, pitchDeg: 10}));
    expect(up[0]).toBeGreaterThan(level[0]);
  });

  it(`길에서 ${REJOIN_METERS}m 안이면 길 위에서 출발한 것으로 그린다(GPS 옆 오차로 선이 비켜 보이지 않게)`, () => {
    const off = projectRoutePath({...base, here: M(0, 4)});
    expect(Math.abs(off[0][0].x - 200)).toBeLessThan(1);
  });
});
