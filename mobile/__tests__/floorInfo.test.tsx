import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {FloorInfoSection} from '../src/components/FloorInfoSection';
import {attribution, hasFloorInfo} from '../src/lib/floorInfo';
import type {BuildingFloorInfo} from '../src/types/building';

const info: BuildingFloorInfo = {
  note: '30동(자연과학대학) 항노화신소재과학과 등이 있습니다.',
  floors: [
    {label: '1층', floorMin: 1, floorMax: 1, items: ['학생상담센터', '항노화신소재과학과']},
    {label: '2층', floorMin: 2, floorMax: 2, items: ['제약공학과']},
  ],
  source: 'gnu-campusmap',
  collectedAt: '2026-11-30',
};
const text = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => (n.type as unknown) === 'Text').map(n => [].concat(n.props.children).join('')).join(' | ');
const render = (i?: BuildingFloorInfo) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    r = ReactTestRenderer.create(<FloorInfoSection info={i} />);
  });
  return r;
};

describe('층별 안내', () => {
  it('층마다 시설 목록과 출처·수집일을 보여 준다', () => {
    const t = text(render(info));
    expect(t).toContain('1층');
    expect(t).toContain('학생상담센터 · 항노화신소재과학과');
    expect(t).toContain('출처: 경상국립대학교 캠퍼스맵 (2026-11-30 수집)');
  });
  it('안내가 없으면(undefined/빈 floors+note 없음) 아무것도 그리지 않는다', () => {
    expect(hasFloorInfo(undefined)).toBe(false);
    expect(hasFloorInfo({note: null, floors: [], source: null, collectedAt: null})).toBe(false);
    expect(render(undefined).toJSON()).toBeNull();
  });
  it('개요 문구만 있어도 보여 준다', () => {
    expect(hasFloorInfo({note: '설명', floors: [], source: 'x', collectedAt: null})).toBe(true);
  });
  it('수집일이 없으면 출처만, 알 수 없는 출처는 그대로 표기', () => {
    expect(attribution({...info, collectedAt: null})).toBe('출처: 경상국립대학교 캠퍼스맵');
    expect(attribution({...info, source: 'other'})).toContain('출처: other');
  });
});
