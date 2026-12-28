/**
 * AR 현장 화면 단위 테스트 — 센서·위치·네이티브 AR 은 가짜로 두고, 화면이 그 값으로
 * 라벨 갱신 주기·방위 유효성·라벨 누르기·화면 도구 숨기기·테스트 위치를 제대로 엮는지 본다.
 */
import React from 'react';
import {NativeModules} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {AR_LABEL_ANIM_MS, AR_LABEL_UPDATE_MS} from '../src/config/ar';
import type {OverlayMarker} from '../src/lib/arOverlay';
import {AR_TEST_POINT} from '../src/lib/arTestLocation';
import {useAppStore} from '../src/store/useAppStore';

// ── 가짜 입력 ──────────────────────────────────────────────
const pos = {latitude: 35.1532, longitude: 128.0986};
const north = (id: number, m: number) => ({
  id,
  legacyBuildNum: id,
  name: `건물${id}`,
  college: null,
  wifi: false,
  imageUrl: null,
  latitude: pos.latitude + m / 110574,
  longitude: pos.longitude,
});
const mockState = {
  location: pos as {latitude: number; longitude: number} | null,
  sensor: {azimuth: 0, pitch: 0, roll: 0, valid: false} as {azimuth: number; pitch: number; roll: number; valid?: boolean},
  buildings: [north(1, 60), north(2, 90)],
  arSupported: false,
  onPose: null as null | ((e: {nativeEvent: unknown}) => void),
};
const mockNavigate = jest.fn();

jest.mock('../src/hooks/useSessionActive', () => ({useSessionActive: () => true}));
jest.mock('../src/hooks/useUserLocation', () => ({useUserLocation: () => ({location: mockState.location})}));
jest.mock('../src/hooks/useBuildings', () => ({
  useBuildings: () => ({data: mockState.buildings}),
  useContainingBuilding: () => ({data: []}),
  useFloorInfo: () => ({data: undefined, isLoading: false}),
}));
jest.mock('../src/hooks/useSensors', () => ({
  ...jest.requireActual('../src/hooks/useSensors'),
  useSensors: () => ({sensor: mockState.sensor, arSupported: false, platform: 'ios'}),
}));
jest.mock('../src/hooks/useRouteGuide', () => ({
  useRouteGuide: () => ({targetId: null, route: null, state: null, error: null, retry: jest.fn()}),
}));
jest.mock('../src/screens/ExploreScreen', () => ({useExploreTop: () => 80}));
jest.mock('../src/native/GSCARSessionView', () => {
  const ReactLib = require('react');
  const {View} = require('react-native');
  return {
    GSCARSessionView: (props: {onPose: (e: {nativeEvent: unknown}) => void}) => {
      mockState.onPose = props.onPose;
      return ReactLib.createElement(View, {testID: 'native-ar'});
    },
  };
});
// 라벨 레이어는 화면이 넘기는 값만 본다(라벨 자체의 그리기·누르기는 arLabelPress.test 에서 확인)
jest.mock('../src/components/ArOverlay', () => ({ArOverlay: jest.fn(() => null)}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({navigate: mockNavigate}),
}));

import {ArOverlay} from '../src/components/ArOverlay';
import {ARScreen} from '../src/screens/ARScreen';

type OverlayProps = {
  markers: (OverlayMarker & {exiting?: boolean})[];
  onPress?: (id: number) => void;
  animateMs?: number;
  pinnedId?: number | null;
};
const lastOverlay = (): OverlayProps => {
  const calls = (ArOverlay as unknown as jest.Mock).mock.calls;
  return calls[calls.length - 1][0] as OverlayProps;
};
const shownIds = () => lastOverlay().markers.filter(m => !m.exiting).map(m => m.id).sort();

async function mount() {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<ARScreen />);
  });
  // isARSupported 프라미스 → 카메라/네이티브 모드 결정
  await act(async () => {
    await Promise.resolve();
  });
  return r;
}
const rerender = (r: ReactTestRenderer.ReactTestRenderer) => act(() => r.update(<ARScreen />));
const tick = (ms = AR_LABEL_UPDATE_MS) => act(() => jest.advanceTimersByTime(ms));
const text = (r: ReactTestRenderer.ReactTestRenderer) => JSON.stringify(r.toJSON());
const pressable = (r: ReactTestRenderer.ReactTestRenderer, label: string) =>
  r.root.find(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');

beforeEach(() => {
  jest.useFakeTimers();
  (ArOverlay as unknown as jest.Mock).mockClear();
  mockNavigate.mockClear();
  mockState.location = pos;
  mockState.sensor = {azimuth: 0, pitch: 0, roll: 0, valid: false};
  mockState.arSupported = false;
  mockState.onPose = null;
  NativeModules.GSCARModule = {isARSupported: () => Promise.resolve(mockState.arSupported), getSensorData: jest.fn()};
  useAppStore.setState({arControlsHidden: false, routeTargetId: null});
});
afterEach(() => {
  jest.useRealTimers();
});

describe('AR 현장 화면 — 방위 유효성', () => {
  it('나침반 첫 값을 받기 전(valid=false)에는 0° 를 북쪽으로 쓰지 않는다 — 라벨 없음, "방위 확인 중"', async () => {
    const r = await mount();
    tick(500);
    expect(lastOverlay().markers).toHaveLength(0);
    expect(text(r)).toContain('방위 확인 중');
  });

  it('유효한 방위가 오면 다음 주기에 그 방향 건물 라벨이 나온다', async () => {
    const r = await mount();
    mockState.sensor = {azimuth: 0, pitch: 0, roll: 0, valid: true};
    rerender(r);
    tick();
    expect(shownIds()).toEqual([1, 2]);
    expect(text(r)).toContain('방위 0°');
  });
});

describe('AR 현장 화면 — 라벨 갱신 주기', () => {
  it(`라벨 위치는 센서 값마다가 아니라 ${AR_LABEL_UPDATE_MS}ms 주기로만 바뀌고, 이동 시간은 ${AR_LABEL_ANIM_MS}ms`, async () => {
    const r = await mount();
    mockState.sensor = {azimuth: 0, pitch: 0, roll: 0, valid: true};
    rerender(r);
    tick();
    const x0 = lastOverlay().markers.find(m => m.id === 1)!.x;
    expect(lastOverlay().animateMs).toBe(AR_LABEL_ANIM_MS);

    // 오른쪽으로 10° 돌림 — 주기가 오기 전에는 라벨을 옮기지 않는다
    mockState.sensor = {azimuth: 10, pitch: 0, roll: 0, valid: true};
    rerender(r);
    rerender(r);
    expect(lastOverlay().markers.find(m => m.id === 1)!.x).toBe(x0);

    // 주기가 지나면 건물이 화면 왼쪽으로 이동한다(평활화 때문에 한 번에 10° 전부는 아니다)
    tick();
    const x1 = lastOverlay().markers.find(m => m.id === 1)!.x;
    expect(x1).toBeLessThan(x0);
  });

  it('시야에서 빠진 건물은 바로 지우지 않고 한 주기 동안 사라지는 중(exiting)으로 남는다', async () => {
    const r = await mount();
    mockState.sensor = {azimuth: 0, pitch: 0, roll: 0, valid: true};
    rerender(r);
    tick();
    // 뒤로 돌아섬(평활화가 따라오도록 여러 번)
    for (let i = 0; i < 30; i++) {
      mockState.sensor = {azimuth: 180, pitch: 0, roll: 0, valid: true};
      rerender(r);
    }
    tick();
    const ms = lastOverlay().markers;
    expect(ms.every(m => m.exiting)).toBe(true);
    expect(ms.every(m => m.opacity === 0)).toBe(true);
    tick();
    expect(lastOverlay().markers).toHaveLength(0);
  });
});

describe('AR 현장 화면 — 라벨 누르기·화면 도구', () => {
  it('라벨을 누르면 화면을 떠나지 않고 바닥에 그 건물 시트가 뜬다 — 라벨은 핀 강조, 같은 자리의 상태 줄은 감춘다', async () => {
    const r = await mount();
    mockState.sensor = {azimuth: 0, pitch: 0, roll: 0, valid: true};
    rerender(r);
    tick();
    act(() => lastOverlay().onPress!(2));
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(text(r)).toContain('건물2');
    expect(r.root.findAll(n => n.props.accessibilityLabel === '건물 정보 닫기')).not.toHaveLength(0);
    // 돌아갈 목록이 없는 화면이라 "‹ 주변 건물" 줄은 없다
    expect(r.root.findAll(n => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.endsWith('목록으로 돌아가기'))).toHaveLength(0);
    tick();
    expect(lastOverlay().pinnedId).toBe(2);
    const statusBar = r.root.findAll(n => n.props.pointerEvents === 'none' && JSON.stringify(n.props.style ?? '').includes('"display":"none"'));
    expect(statusBar).not.toHaveLength(0);
  });

  it('건물 시트: 상세 보기 → 건물 상세, 길찾기 → 그 건물로 길안내, ✕ → 시트만 닫힘', async () => {
    const r = await mount();
    // 공통 시트는 머리 부분 높이를 잰 뒤에 시트를 띄운다 — 테스트 렌더러에는 배치가 없어 직접 알려 준다
    const openSheet = (id: number) => {
      act(() => lastOverlay().onPress!(id));
      act(() => {
        // 시트 안의 배치만(화면 전체 상자는 빼고 — 그건 라벨 영역 크기다)
        const has = (n: ReactTestRenderer.ReactTestInstance, label: string) => n.findAll(c => c.props.accessibilityLabel === label).length > 0;
        r.root
          .findAll(n => typeof n.props.onLayout === 'function' && has(n, '건물 정보 닫기') && !has(n, '화면 도구 숨기기'))
          .forEach(n => n.props.onLayout({nativeEvent: {layout: {height: 160, width: 360, x: 0, y: 0}}}));
      });
    };
    openSheet(2);
    const pressText = (label: string) => {
      const nodes = r.root.findAll(n => typeof n.props.onPress === 'function' && n.findAll(c => c.props.children === label).length > 0);
      act(() => nodes[nodes.length - 1].props.onPress());
    };
    pressText('상세 보기');
    expect(mockNavigate).toHaveBeenCalledWith('BuildingDetail', {buildingId: 2});

    act(() => pressable(r, '건물 정보 닫기').props.onPress());
    expect(r.root.findAll(n => n.props.accessibilityLabel === '건물 정보 닫기')).toHaveLength(0);
    expect(useAppStore.getState().routeTargetId).toBeNull();

    openSheet(1);
    pressText('길찾기');
    expect(useAppStore.getState().routeTargetId).toBe(1);
    expect(r.root.findAll(n => n.props.accessibilityLabel === '건물 정보 닫기')).toHaveLength(0);
  });

  it('화면 도구 숨기기: 거리 칩·시야 컨트롤·테스트 위치·상태 표시가 사라지고 다시 누르면 돌아온다', async () => {
    const r = await mount();
    expect(r.root.findAll(n => n.props.accessibilityLabel === '라벨 거리 100미터')).not.toHaveLength(0);
    expect(r.root.findAll(n => n.props.accessibilityLabel === '시야 넓히기')).not.toHaveLength(0);
    act(() => pressable(r, '화면 도구 숨기기').props.onPress());
    expect(useAppStore.getState().arControlsHidden).toBe(true);
    expect(r.root.findAll(n => n.props.accessibilityLabel === '라벨 거리 100미터')).toHaveLength(0);
    expect(r.root.findAll(n => n.props.accessibilityLabel === '시야 넓히기')).toHaveLength(0);
    expect(text(r)).not.toContain('방위 확인 중');
    act(() => pressable(r, '화면 도구 보이기').props.onPress());
    expect(r.root.findAll(n => n.props.accessibilityLabel === '라벨 거리 100미터')).not.toHaveLength(0);
  });

  it('거리 칩을 바꾸면 다음 주기를 기다리지 않고 바로 반영한다(보이던 건물은 +15m 여유 — 히스테리시스)', async () => {
    const r = await mount();
    mockState.sensor = {azimuth: 0, pitch: 0, roll: 0, valid: true};
    rerender(r);
    tick();
    expect(shownIds()).toEqual([1, 2]);
    act(() => pressable(r, '라벨 거리 50미터').props.onPress());
    // 90m 는 바로 빠지고, 60m 는 직전에 보이던 건물이라 50 + 15m 안이어서 남는다
    expect(shownIds()).toEqual([1]);
    // 처음부터 50m 였다면 60m 건물도 나오지 않는다(앞 화면을 내리고 새로 연다)
    act(() => r.unmount());
    (ArOverlay as unknown as jest.Mock).mockClear();
    mockState.sensor = {azimuth: 0, pitch: 0, roll: 0, valid: false};
    const r2 = await mount();
    act(() => pressable(r2, '라벨 거리 50미터').props.onPress());
    mockState.sensor = {azimuth: 0, pitch: 0, roll: 0, valid: true};
    rerender(r2);
    tick();
    expect(shownIds()).toEqual([]);
  });
});

describe('AR 현장 화면 — 테스트 위치(개발 빌드)', () => {
  it('켜면 GPS 대신 테스트 위치 기준으로 건물을 고른다', async () => {
    mockState.location = {latitude: 37.5665, longitude: 126.978}; // 서울
    mockState.buildings = [
      {...north(3, 0), latitude: AR_TEST_POINT.latitude + 50 / 110574, longitude: AR_TEST_POINT.longitude},
    ];
    const r = await mount();
    mockState.sensor = {azimuth: 0, pitch: 0, roll: 0, valid: true};
    rerender(r);
    tick();
    expect(shownIds()).toEqual([]);
    act(() => pressable(r, '테스트 위치(교육문화센터 앞) 사용').props.onPress());
    tick();
    expect(shownIds()).toEqual([3]);
    expect(text(r)).toContain('테스트 위치(교육문화센터 앞)');
    mockState.buildings = [north(1, 60), north(2, 90)];
  });
});

describe('AR 현장 화면 — 네이티브 AR(ARKit) 포즈', () => {
  it('절대 방위 포즈(ARKit gravityAndHeading)는 나침반 없이 바로 쓴다', async () => {
    mockState.arSupported = true;
    const r = await mount();
    expect(r.root.findAll(n => n.props.testID === 'native-ar')).not.toHaveLength(0);
    act(() => mockState.onPose!({nativeEvent: {azimuth: 0, pitch: 0, roll: 0, absolute: true}}));
    tick();
    expect(shownIds()).toEqual([1, 2]);
  });

  it('상대 포즈(ARCore)는 나침반 값이 유효해지기 전에는 라벨을 내지 않는다', async () => {
    mockState.arSupported = true;
    const r = await mount();
    act(() => mockState.onPose!({nativeEvent: {azimuth: 30, pitch: 0, roll: 0, absolute: false}}));
    tick(300);
    expect(lastOverlay().markers).toHaveLength(0);
    // 나침반이 유효해지면 보정이 모이는 동안은 나침반 값을 그대로 쓴다
    mockState.sensor = {azimuth: 0, pitch: 0, roll: 0, valid: true};
    rerender(r);
    tick();
    expect(shownIds()).toEqual([1, 2]);
  });
});
