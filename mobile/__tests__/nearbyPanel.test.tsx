import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {NearbyPanel} from '../src/components/NearbyPanel';
import type {BuildingSummary, NearbyBuilding} from '../src/types/building';

const nearby: NearbyBuilding[] = Array.from({length: 47}, (_, i) => ({
  id: i + 1, name: `건물${i + 1}`, latitude: 35.15, longitude: 128.09, college: i === 0 ? '본부' : '공과대학', distanceMeters: 10 * (i + 1),
}));
const buildings: BuildingSummary[] = nearby.map(n => ({
  id: n.id, legacyBuildNum: n.id, name: n.name, latitude: n.latitude, longitude: n.longitude, college: n.college, wifi: false, imageUrl: null,
}));

function render() {
  const handlers = {onSelect: jest.fn(), onOpenFloors: jest.fn(), onRoute: jest.fn(), onHeight: jest.fn()};
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<NearbyPanel nearby={nearby} buildings={buildings} loading={false} top={100} bottom={110} {...handlers} />);
  });
  // 공통 시트는 머리 부분 높이를 잰 뒤에 시트를 띄운다 — 테스트 렌더러에는 배치가 없어 직접 알려 준다
  act(() => {
    r.root.findAll(n => typeof n.props.onLayout === 'function').forEach(n => n.props.onLayout({nativeEvent: {layout: {height: 70, width: 360, x: 0, y: 0}}}));
  });
  return {r, handlers};
}

const text = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAllByType(Text)
    .map(n => [n.props.children].flat(3).filter(c => typeof c === 'string' || typeof c === 'number').join(''))
    .join('|');
const pressLabel = (r: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const node = r.root.findAll(n => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === label);
  act(() => node[node.length - 1].props.onPress());
};
/** 그 글자를 가진 가장 안쪽 버튼 중 첫 번째(카드 목록이면 가장 가까운 건물) */
const pressText = (r: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const nodes = r.root.findAll(n => typeof n.props.onPress === 'function' && n.findAll(c => c.props.children === label).length > 0);
  const innermost = nodes.filter(n => !nodes.some(o => o !== n && n.findAll(c => c === o).length > 0));
  act(() => innermost[0].props.onPress());
};

describe('NearbyPanel', () => {
  it('손잡이 탭: 중간 → 전체 → 접힘 → 중간 으로 순환한다', () => {
    const {r} = render();
    expect(text(r)).toContain('더 보기'); // 처음은 중간
    pressLabel(r, '주변 건물 시트 전체 펼치기');
    expect(text(r)).toContain('접기');
    pressLabel(r, '주변 건물 시트 접기');
    expect(text(r)).toContain('펼치기');
    pressLabel(r, '주변 건물 시트 펼치기');
    expect(text(r)).toContain('더 보기');
    act(() => r.unmount());
  });

  it('47개 목록·칩 필터·카드 버튼이 동작한다', () => {
    const {r, handlers} = render();
    expect(text(r)).toContain('주변 건물 47개');
    expect(text(r)).toContain('건물20'); // 목록이 가상화되어 처음에는 앞부분만 그린다
    pressText(r, '도서관·행정');
    expect(text(r)).toContain('건물1');
    expect(text(r)).not.toContain('건물2|');
    pressText(r, '전체');
    pressText(r, '길찾기');
    pressText(r, '층별 안내');
    expect(handlers.onRoute).toHaveBeenCalledWith(1);
    expect(handlers.onOpenFloors).toHaveBeenCalledWith(1);
    act(() => r.unmount());
  });
});
