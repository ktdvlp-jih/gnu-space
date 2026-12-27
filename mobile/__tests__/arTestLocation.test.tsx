import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ArTestLocationToggle} from '../src/components/ArTestLocationToggle';
import {CAMPUS_POINT} from '../src/lib/campus';
import {AR_TEST_POINT, resolveArLocation} from '../src/lib/arTestLocation';
import {nearbyFromBuildings} from '../src/lib/geo';

const gps = {latitude: 37.5665, longitude: 126.978}; // 서울 — 캠퍼스에서 약 290km

describe('resolveArLocation — AR 현장 테스트 위치', () => {
  it('꺼져 있으면 GPS 위치 그대로', () => {
    expect(resolveArLocation(gps, false, true)).toEqual({location: gps, isTest: false});
    expect(resolveArLocation(null, false, true)).toEqual({location: null, isTest: false});
  });
  it('켜면 GPS 와 무관하게 캠퍼스 중심(GPS 가 아직 없어도)', () => {
    expect(resolveArLocation(gps, true, true)).toEqual({location: CAMPUS_POINT, isTest: true});
    expect(resolveArLocation(null, true, true).location).toBe(AR_TEST_POINT);
  });
  it('기능이 꺼진 빌드(출시)에서는 켜져 있어도 항상 GPS', () => {
    expect(resolveArLocation(gps, true, false)).toEqual({location: gps, isTest: false});
  });
  it('같은 객체를 돌려줘 화면이 매번 다시 계산하지 않는다', () => {
    expect(resolveArLocation(gps, true, true).location).toBe(resolveArLocation(null, true, true).location);
  });
  it('멀리 있어도 테스트 위치를 켜면 캠퍼스 건물이 반경 안에 들어온다', () => {
    const b = {id: 1, legacyBuildNum: 1, wifi: false, imageUrl: null, name: '중앙도서관', college: null, latitude: CAMPUS_POINT.latitude + 0.0005, longitude: CAMPUS_POINT.longitude};
    expect(nearbyFromBuildings([b], resolveArLocation(gps, false, true).location, 200)).toHaveLength(0);
    expect(nearbyFromBuildings([b], resolveArLocation(gps, true, true).location, 200)).toHaveLength(1);
  });
});

describe('ArTestLocationToggle', () => {
  it('누르면 켜기/끄기를 알리고 상태를 접근성으로 노출한다', () => {
    const onChange = jest.fn();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(<ArTestLocationToggle on={false} onChange={onChange} top={100} />);
    });
    const btn = r.root.find(n => n.props.accessibilityRole === 'switch' && typeof n.props.onPress === 'function');
    expect(btn.props.accessibilityState).toEqual({checked: false});
    act(() => btn.props.onPress());
    expect(onChange).toHaveBeenCalledWith(true);
    act(() => r.update(<ArTestLocationToggle on onChange={onChange} top={100} />));
    expect(JSON.stringify(r.toJSON())).toContain('테스트 위치 켜짐');
  });
});
