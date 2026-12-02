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
