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
  const el = (hidden: boolean) => <NearbyPanel nearby={nearby} buildings={buildings} loading={false} top={100} bottom={110} hidden={hidden} {...handlers} />;
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(el(false));
  });
  // 공통 시트는 머리 부분 높이를 잰 뒤에 시트를 띄운다 — 테스트 렌더러에는 배치가 없어 직접 알려 준다
  act(() => {
    r.root.findAll(n => typeof n.props.onLayout === 'function').forEach(n => n.props.onLayout({nativeEvent: {layout: {height: 70, width: 360, x: 0, y: 0}}}));
  });
  /** 건물 시트가 이 자리를 쓰는 동안처럼 감추거나 다시 보인다 */
  const setHidden = (hidden: boolean) => act(() => r.update(el(hidden)));
  return {r, handlers, setHidden};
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

  it('감춰도(건물 시트가 떠 있는 동안) 내리지 않고 그대로 둔다 — 다시 보이면 접어 둔 단계·고른 칩이 그대로다', () => {
    const {r, setHidden} = render();
    pressLabel(r, '주변 건물 시트 전체 펼치기');
    pressLabel(r, '주변 건물 시트 접기'); // 사용자가 접어 둠
    pressText(r, '도서관·행정');
    setHidden(true);
    const area = r.root.findAll(n => n.props.accessibilityElementsHidden === true);
    expect(area).not.toHaveLength(0);
    expect(area[0].props.pointerEvents).toBe('none'); // 감춘 시트는 지도 터치를 가로채지 않는다
    expect(area[0].props.importantForAccessibility).toBe('no-hide-descendants');
    setHidden(false);
    expect(r.root.findAll(n => n.props.accessibilityElementsHidden === true)).toHaveLength(0);
    expect(text(r)).toContain('펼치기'); // 처음 화면(중간 단계 '더 보기')으로 다시 올라오지 않는다
    expect(text(r)).not.toContain('더 보기');
    expect(text(r)).not.toContain('건물2|');
    act(() => r.unmount());
  });
});
