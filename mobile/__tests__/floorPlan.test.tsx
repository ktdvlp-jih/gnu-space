import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {findRoom, floorOfRoom, initialFloor, isUncertain, roomColor} from '../src/lib/floorPlan';
import {fontFor, splitLabel} from '../src/components/FloorPlanView';
import {FloorPlanScreen} from '../src/screens/FloorPlanScreen';
import type {FloorPlan, PlanRoom} from '../src/types/building';

const room = (id: string, over: Partial<PlanRoom> = {}): PlanRoom => ({
  id, label: `${id}호`, type: 'classroom', x: 0, y: 0, w: 10, h: 10,
  detail: '설명', source: 'db', confidence: 'high', ...over,
});
const plan = (floor: number, rooms: PlanRoom[]): FloorPlan => ({
  floor, source: 's', layout: {version: 1, kind: 'schematic', size: {w: 100, h: 56}, rooms},
});
const plans = [plan(3, [room('301'), room('302', {confidence: 'low'})]), plan(4, [room('408')])];

describe('floorPlan 순수 로직', () => {
  it('호실 번호로 층을 구한다', () => {
    expect(floorOfRoom(408)).toBe(4);
    expect(floorOfRoom(1203)).toBe(12);
    expect(floorOfRoom(50)).toBeNull();
    expect(floorOfRoom(NaN)).toBeNull();
  });
  it('호실이 어느 층 어느 방인지 찾는다', () => {
    expect(findRoom(plans, 408)?.floor).toBe(4);
    expect(findRoom(plans, 301)?.room.id).toBe('301');
    expect(findRoom(plans, 999)).toBeNull();
  });
  it('처음 열 층: 호실 층 → 호실 번호 추정 층 → 첫 층', () => {
    expect(initialFloor(plans, 408)).toBe(4);
    expect(initialFloor(plans, 399)).toBe(3); // 방은 없지만 3층 도식은 있다
    expect(initialFloor(plans, 999)).toBe(3); // 추정 층(9)의 도식이 없으면 첫 층
    expect(initialFloor(plans)).toBe(3);
    expect(initialFloor([], 408)).toBeNull();
  });
  it('신뢰도 낮은 방과 알 수 없는 종류의 색 처리', () => {
    expect(isUncertain(room('x', {confidence: 'low'}))).toBe(true);
    expect(isUncertain(room('x'))).toBe(false);
    expect(roomColor('unknown-type')).toBe('#eeeeee');
  });
});

describe('도식 라벨', () => {
  it('긴 이름은 두 줄로 나누고 짧은 이름은 그대로', () => {
    expect(splitLabel('408호 컴퓨터과학과')).toEqual(['408호', '컴퓨터과학과']);
    expect(splitLabel('열람실')).toEqual(['열람실']);
    expect(splitLabel('415호 컴퓨터비전연구실')).toEqual(['415호', '컴퓨터비전연구실']);
  });
  it('방 폭에 맞춰 글자 크기를 줄이되 하한·상한을 둔다', () => {
    expect(fontFor(100, '가')).toBe(3.2);
    expect(fontFor(10, '컴퓨터비전연구실')).toBeGreaterThanOrEqual(1.8);
    expect(fontFor(16, '컴퓨터과학과')).toBeLessThan(fontFor(16, '408호'));
  });
});

jest.mock('../src/hooks/useBuildings', () => ({
  useBuilding: () => ({data: {id: 1, name: '컴퓨터과학관'}}),
  useFloorPlans: () => ({data: mockPlans, isLoading: false}),
}));
let mockPlans: FloorPlan[] = [];

const allText = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => (n.type as unknown) === 'Text').map(n => [].concat(n.props.children).join('')).join(' | ');

function render(roomNumber?: number) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    r = ReactTestRenderer.create(
      <FloorPlanScreen
        {...({route: {params: {buildingId: 1, roomNumber}}, navigation: {}} as unknown as React.ComponentProps<typeof FloorPlanScreen>)}
      />,
    );
  });
  return r;
}

describe('FloorPlanScreen', () => {
  it('도식이 없으면 안내 문구', () => {
    mockPlans = [];
    expect(allText(render())).toContain('등록된 층별 도식이 없습니다');
  });
  it('호실로 들어오면 그 층을 열고 방 정보(출처·신뢰도)를 보여 준다', () => {
    mockPlans = plans;
    const text = allText(render(408));
    expect(text).toContain('408호');
    expect(text).toContain('출처: db');
    expect(text).toContain('신뢰도: 확실');
    expect(text).toContain('도식입니다'); // 면책 문구
  });
  it('호실 없이 열면 첫 층을 열고 안내만 보인다', () => {
    mockPlans = plans;
    expect(allText(render())).toContain('방을 누르면');
  });
});
