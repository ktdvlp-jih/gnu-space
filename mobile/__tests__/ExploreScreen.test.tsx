import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {NavigationContainer} from '@react-navigation/native';
import {ExploreScreen} from '../src/screens/ExploreScreen';
import {ARScreen} from '../src/screens/ARScreen';
import {MapScreen} from '../src/screens/MapScreen';
import {VirtualARScreen} from '../src/screens/VirtualARScreen';
import {useAppStore} from '../src/store/useAppStore';

jest.mock('../src/screens/ARScreen', () => ({ARScreen: jest.fn(() => null)}));
jest.mock('../src/screens/MapScreen', () => ({MapScreen: jest.fn(() => null)}));
jest.mock('../src/screens/VirtualARScreen', () => ({VirtualARScreen: jest.fn(() => null)}));

function render() {
  const client = new QueryClient();
  let r!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    r = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <NavigationContainer>
          <ExploreScreen />
        </NavigationContainer>
      </QueryClientProvider>,
    );
  });
  return r;
}

describe('ExploreScreen 토글', () => {
  beforeEach(() => {
    (ARScreen as jest.Mock).mockClear();
    (MapScreen as jest.Mock).mockClear();
    (VirtualARScreen as jest.Mock).mockClear();
    useAppStore.setState({exploreMode: 'map'});
  });

  it('기본은 위치 기반(지도)만 마운트한다', () => {
    render();
    expect(MapScreen).toHaveBeenCalled();
    expect(ARScreen).not.toHaveBeenCalled();
  });

  it('AR 로 전환하면 지도는 언마운트되고 AR 만 마운트된다 (동시 마운트 없음)', () => {
    const r = render();
    const tabs = r.root.findAll(
      n => typeof n.type === 'string' && n.props.accessibilityRole === 'tab',
    );
    expect(tabs).toHaveLength(3); // 위치 기반 / AR 현장 / AR 가상
    ReactTestRenderer.act(() => tabs[1].props.onClick());
    expect(useAppStore.getState().exploreMode).toBe('ar');
    expect(ARScreen).toHaveBeenCalled();
    // 마지막 렌더에서 지도 화면이 트리에 없어야 한다
    expect(r.root.findAllByType(MapScreen as unknown as React.ComponentType)).toHaveLength(0);
    expect(r.root.findAllByType(ARScreen as unknown as React.ComponentType)).toHaveLength(1);
  });

  it('AR 가상 모드는 카메라 화면(ARScreen)을 마운트하지 않는다', () => {
    const r = render();
    const tabs = r.root.findAll(
      n => typeof n.type === 'string' && n.props.accessibilityRole === 'tab',
    );
    (MapScreen as jest.Mock).mockClear(); // 초기 렌더(지도) 호출 이력 제거
    ReactTestRenderer.act(() => tabs[2].props.onClick());
    expect(useAppStore.getState().exploreMode).toBe('ar-virtual');
    expect(VirtualARScreen).toHaveBeenCalled();
    expect(ARScreen).not.toHaveBeenCalled();
    expect(MapScreen).not.toHaveBeenCalled();
  });
});
