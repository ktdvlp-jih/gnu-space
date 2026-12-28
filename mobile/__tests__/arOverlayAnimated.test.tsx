import React from 'react';
import {Animated} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ArOverlay} from '../src/components/ArOverlay';
import type {OverlayMarker} from '../src/lib/arOverlay';

const marker = (over: Partial<OverlayMarker> = {}): OverlayMarker => ({
  id: 1,
  name: '중앙도서관',
  college: null,
  latitude: 35.15,
  longitude: 128.09,
  distanceMeters: 80,
  x: 200,
  angle: 0,
  y: 400,
  width: 140,
  height: 44,
  scale: 1,
  opacity: 1,
  zIndex: 920,
  t: 0.4,
  color: '#000',
  ...over,
});

describe('ArOverlay animateMs — 주기 사이를 부드럽게 잇는 라벨', () => {
  let timing: jest.SpyInstance;
  beforeEach(() => {
    timing = jest.spyOn(Animated, 'timing');
  });
  afterEach(() => timing.mockRestore());

  const targets = () =>
    timing.mock.calls.map(([, cfg]) => (cfg as Animated.TimingAnimationConfig).toValue as number);

  it('처음에는 제자리에서 투명도만 0 → 목표로 나타난다(위치 애니메이션 없음)', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(<ArOverlay markers={[marker()]} variant="card" animateMs={500} />);
    });
    expect(JSON.stringify(r.toJSON())).toContain('중앙도서관');
    expect(targets()).toEqual([1, 1]); // opacity, scale
    expect(timing.mock.calls.every(([, c]) => (c as Animated.TimingAnimationConfig).duration === 500)).toBe(true);
    expect(timing.mock.calls.every(([, c]) => (c as Animated.TimingAnimationConfig).useNativeDriver === true)).toBe(true);
  });

  it('목표가 바뀌면 같은 시간 동안 새 위치로 움직이고, 3px 미만 변화는 위치를 움직이지 않는다', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(<ArOverlay markers={[marker()]} variant="card" animateMs={500} />);
    });
    timing.mockClear();
    act(() => r.update(<ArOverlay markers={[marker({x: 260})]} variant="card" animateMs={500} />));
    // opacity, scale, x(260 - 70), y
    expect(targets()).toEqual([1, 1, 190, 400]);
    timing.mockClear();
    act(() => r.update(<ArOverlay markers={[marker({x: 261, opacity: 0.9})]} variant="card" animateMs={500} />));
    expect(targets()).toEqual([0.9, 1]);
  });

  it('사라질 때(투명도 0)는 주기(500ms) 안에 끝나도록 더 빨리 흐려진다', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(<ArOverlay markers={[marker()]} variant="card" animateMs={600} />);
    });
    timing.mockClear();
    act(() => r.update(<ArOverlay markers={[marker({opacity: 0, x: -100})]} variant="card" animateMs={600} />));
    const fade = timing.mock.calls[0][1] as Animated.TimingAnimationConfig;
    expect(fade.toValue).toBe(0);
    expect(fade.duration).toBe(450);
  });

  it('animateMs 가 없으면 즉시 배치한다(애니메이션 없음)', () => {
    act(() => {
      ReactTestRenderer.create(<ArOverlay markers={[marker()]} variant="card" />);
    });
    expect(timing).not.toHaveBeenCalled();
  });
});
