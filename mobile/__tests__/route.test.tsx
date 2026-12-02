import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {routeErrorMessage} from '../src/api/routes';
import {RouteBanner} from '../src/components/RouteBanner';
import {formatWalkTime, regionForRoute} from '../src/lib/route';
import type {WalkingRoute} from '../src/types/route';

const route: WalkingRoute = {
  destination: {id: 2, name: '도서관'},
  distanceMeters: 149,
  durationSeconds: 124,
  includesSteps: true,
  startAccessMeters: 4,
  endAccessMeters: 27,
  points: [{latitude: 35.153, longitude: 128.098}, {latitude: 35.155, longitude: 128.1}],
  attribution: '© OpenStreetMap contributors (ODbL)',
};

function textOf(el: React.ReactElement): string {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(el);
  });
  return JSON.stringify(r.toJSON());
}

const banner = (over: Partial<React.ComponentProps<typeof RouteBanner>>) => (
  <RouteBanner
    destinationName="도서관"
    route={undefined}
    error={null}
    fromCampusCenter={false}
    top={0}
    onRetry={() => {}}
    onClose={() => {}}
    {...over}
  />
);

describe('route 도우미', () => {
  it('도보 시간은 올림, 최소 1분', () => {
    expect(formatWalkTime(0)).toBe('약 1분');
    expect(formatWalkTime(124)).toBe('약 3분');
    expect(formatWalkTime(120)).toBe('약 2분');
  });

  it('영역은 모든 좌표를 포함하고 위쪽 여백이 더 넓다', () => {
    const g = regionForRoute(route.points)!;
    const north = g.latitude + g.latitudeDelta;
    const east = g.longitude + g.longitudeDelta;
    expect(g.latitude).toBeLessThan(35.153);
    expect(g.longitude).toBeLessThan(128.098);
    expect(north).toBeGreaterThan(35.155);
    expect(east).toBeGreaterThan(128.1);
    expect(north - 35.155).toBeGreaterThan(35.153 - g.latitude);
    expect(regionForRoute([])).toBeNull();
  });

  it('점이 하나여도 최소 크기를 가진다', () => {
    expect(regionForRoute([route.points[0]])!.latitudeDelta).toBeGreaterThan(0.001);
  });

  it('422 는 서버 설명, 그 밖은 일반 문구', () => {
    const make = (status: number) => ({isAxiosError: true, response: {status, data: {message: '너무 멀어요'}}});
    expect(routeErrorMessage(make(422))).toBe('너무 멀어요');
    expect(routeErrorMessage(make(500))).toContain('불러오지 못했습니다');
    expect(routeErrorMessage(new Error('x'))).toContain('불러오지 못했습니다');
  });
});

describe('RouteBanner', () => {
  it('로딩·결과·오류·출발지 안내를 구분해 보여 준다', () => {
    expect(textOf(banner({}))).toContain('경로를 찾는 중');
    const done = textOf(banner({route}));
    expect(done).toContain('149m');
    expect(done).toContain('약 3분');
    expect(done).toContain('계단 포함');
    expect(done).toContain('OpenStreetMap');
    expect(done).not.toContain('캠퍼스 중심에서 출발');
    expect(textOf(banner({error: new Error('x'), fromCampusCenter: true}))).toContain('다시 시도');
    expect(textOf(banner({fromCampusCenter: true}))).toContain('캠퍼스 중심에서 출발');
  });
});
