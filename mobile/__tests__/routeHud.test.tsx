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

const st = {pathBearing: 0, rejoining: false, nextTurn: null, alongMeters: 0};
const base = {destinationName: '도서관', route, here: route.points[0], error: null, top: 80, bottom: 20, onRetry: () => {}, onEnd: () => {}};

describe('RouteHud', () => {
  it('안내 문구·남은 거리·종료 버튼', () => {
    const t = text(<RouteHud {...base} state={{...st, instruction: 'right', relativeAngle: 60, remainingMeters: 149, offRouteMeters: 2}} />);
    expect(t).toContain('오른쪽으로');
    expect(t).toContain('도서관까지 149m');
    expect(t).toContain('안내 종료');
  });
  it('도착·로딩·오류', () => {
    expect(text(<RouteHud {...base} state={{...st, instruction: 'arrived', relativeAngle: 0, remainingMeters: 5, offRouteMeters: 1}} />)).toContain('도서관 도착');
    expect(text(<RouteHud {...base} state={null} route={null} />)).toContain('경로를 찾는 중');
    expect(text(<RouteHud {...base} state={null} route={null} error={new Error('x')} />)).toContain('다시 시도');
  });
});

import {guideText} from '../src/components/RouteHud';
import type {GuideState} from '../src/lib/routeGuide';

describe('guideText — 안내 카드 문구', () => {
  const g = (over: Partial<GuideState>): GuideState => ({
    instruction: 'straight',
    relativeAngle: 0,
    pathBearing: 0,
    remainingMeters: 300,
    offRouteMeters: 2,
    rejoining: false,
    nextTurn: null,
    alongMeters: 0,
    ...over,
  });
  it('꺾이는 지점이 멀면 지금 방향 + "N m 앞에서 왼쪽으로"', () => {
    const t = guideText(g({nextTurn: {distanceMeters: 42, direction: 'left'}}), '법학관');
    expect(t.title).toBe('직진');
    expect(t.detail).toContain('42m 앞에서 왼쪽으로');
    expect(t.detail).toContain('법학관까지 300m');
  });
  it('꺾이는 지점 가까이면 큰 글씨가 꺾는 방향', () => {
    expect(guideText(g({nextTurn: {distanceMeters: 6, direction: 'right'}}), '법학관').title).toBe('오른쪽으로');
  });
  it('꺾임이 더 없으면 "목적지까지 길을 따라 직진"', () => {
    expect(guideText(g({}), '법학관').detail).toContain('목적지까지 길을 따라 직진');
  });
  it('길에서 벗어나면 "경로로 이동"', () => {
    const t = guideText(g({rejoining: true, offRouteMeters: 18}), '법학관');
    expect(t.title).toBe('경로로 이동');
    expect(t.detail).toContain('18m');
  });
  it('도착', () => {
    expect(guideText(g({instruction: 'arrived'}), '법학관').title).toBe('법학관 도착');
  });
});
