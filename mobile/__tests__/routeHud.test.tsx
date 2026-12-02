import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {RouteHud} from '../src/components/RouteHud';

const route = {
  destination: {id: 2, name: '도서관'},
  distanceMeters: 149,
  durationSeconds: 124,
  includesSteps: false,
  startAccessMeters: 4,
  endAccessMeters: 27,
  points: [{latitude: 35.1532, longitude: 128.0986}, {latitude: 35.1533, longitude: 128.0995}],
  attribution: '© OpenStreetMap contributors (ODbL)',
};

function text(el: React.ReactElement): string {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(el);
  });
  return JSON.stringify(r.toJSON());
}

const base = {destinationName: '도서관', route, here: route.points[0], error: null, top: 80, bottom: 20, onRetry: () => {}, onEnd: () => {}};

describe('RouteHud', () => {
  it('안내 문구·남은 거리·종료 버튼', () => {
    const t = text(<RouteHud {...base} state={{instruction: 'right', relativeAngle: 60, remainingMeters: 149, offRouteMeters: 2}} />);
    expect(t).toContain('오른쪽으로');
    expect(t).toContain('도서관까지 149m');
    expect(t).toContain('안내 종료');
  });
  it('도착·로딩·오류', () => {
    expect(text(<RouteHud {...base} state={{instruction: 'arrived', relativeAngle: 0, remainingMeters: 5, offRouteMeters: 1}} />)).toContain('도서관 도착');
    expect(text(<RouteHud {...base} state={null} route={null} />)).toContain('경로를 찾는 중');
    expect(text(<RouteHud {...base} state={null} route={null} error={new Error('x')} />)).toContain('다시 시도');
  });
});

import {groundChevrons} from '../src/components/RouteHud';

describe('groundChevrons', () => {
  const nums = (d: string) => d.match(/-?[\d.]+/g)!.map(Number);
  it('정면이면 가로 중앙 대칭, 먼 꺾쇠일수록 위쪽·작게', () => {
    const [near, , far] = groundChevrons(0, 320, 220);
    const n = nums(near);
    const f = nums(far);
    const xs = (v: number[]) => v.filter((_, i) => i % 2 === 0);
    const ys = (v: number[]) => v.filter((_, i) => i % 2 === 1);
    expect((Math.min(...xs(n)) + Math.max(...xs(n))) / 2).toBeCloseTo(160, 0);
    expect(Math.max(...ys(f))).toBeLessThan(Math.max(...ys(n)));
    expect(Math.max(...xs(f)) - Math.min(...xs(f))).toBeLessThan(Math.max(...xs(n)) - Math.min(...xs(n)));
  });
  it('오른쪽으로 꺾으면 먼 꺾쇠가 오른쪽으로 치우친다', () => {
    const far = nums(groundChevrons(40, 320, 220)[2]).filter((_, i) => i % 2 === 0);
    expect((Math.min(...far) + Math.max(...far)) / 2).toBeGreaterThan(160);
  });
});
