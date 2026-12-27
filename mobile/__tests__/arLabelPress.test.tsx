import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ArControlsToggle} from '../src/components/ArControlsToggle';
import {ArOverlay, isPressable, PRESS_MIN_OPACITY} from '../src/components/ArOverlay';
import type {OverlayMarker} from '../src/lib/arOverlay';
import {buildPanoramaHtml, parsePanoramaMessage} from '../src/lib/panorama';
import {useAppStore} from '../src/store/useAppStore';

const marker = (over: Partial<OverlayMarker & {exiting: boolean}> = {}) => ({
  id: 7,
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

/** 라벨 누르기 버튼(건물 상세 열기) — Pressable 은 memo 라 타입으로 찾지 않고 접근성 힌트로 찾는다 */
const labelButtons = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => n.props.accessibilityHint === '건물 상세 정보를 엽니다' && typeof n.props.onPress === 'function', {deep: false});

function render(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(el);
  });
  return r;
}

describe('AR 라벨 누르기 → 건물 상세', () => {
  it.each([
    ['즉시 배치(AR 가상 시뮬레이션)', undefined],
    ['애니메이션(AR 현장)', 240],
  ])('%s: 라벨을 누르면 그 건물 id 로 onPress', (_n, animateMs) => {
    const onPress = jest.fn();
    const r = render(<ArOverlay markers={[marker()]} variant="card" animateMs={animateMs} onPress={onPress} />);
    const [btn] = labelButtons(r);
    expect(labelButtons(r)).toHaveLength(1);
    expect(btn.props.accessibilityLabel).toBe('중앙도서관, 80미터');
    act(() => btn.props.onPress());
    expect(onPress).toHaveBeenCalledWith(7);
  });

  it('사라지는 중이거나 흐린 라벨은 누를 수 없다(잘못 누르기 방지)', () => {
    const r = render(
      <ArOverlay
        markers={[marker({id: 1, exiting: true}), marker({id: 2, opacity: PRESS_MIN_OPACITY - 0.01}), marker({id: 3})]}
        variant="card"
        onPress={jest.fn()}
      />,
    );
    expect(labelButtons(r)).toHaveLength(1);
    expect(isPressable(marker({opacity: PRESS_MIN_OPACITY}))).toBe(true);
  });

  it('onPress 가 없으면 라벨 영역 전체가 터치를 아래 화면으로 넘긴다', () => {
    const r = render(<ArOverlay markers={[marker()]} variant="card" />);
    expect(labelButtons(r)).toHaveLength(0);
    expect(JSON.stringify(r.toJSON())).toContain('"pointerEvents":"none"');
  });

  it('onPress 가 있으면 라벨 사이 빈 곳은 아래로 넘긴다(box-none)', () => {
    const r = render(<ArOverlay markers={[marker()]} variant="card" onPress={jest.fn()} />);
    expect((r.toJSON() as ReactTestRenderer.ReactTestRendererJSON).props.pointerEvents).toBe('box-none');
  });
});

describe('거리뷰 안 라벨 누르기', () => {
  it('label 메시지: 양의 정수 id 만 받는다', () => {
    expect(parsePanoramaMessage(JSON.stringify({type: 'label', id: 12}))).toEqual({type: 'label', id: 12});
    for (const id of ['12', 1.5, -3, 0, null]) {
      expect(parsePanoramaMessage(JSON.stringify({type: 'label', id}))).toBeNull();
    }
  });

  const html = buildPanoramaHtml('abcd1234', 35.15, 128.09)!;
  const src = /function labelAt\(x, y\)\{[\s\S]*?\n\}/.exec(html)![0];
  // eslint-disable-next-line no-new-func
  const make = new Function('labelEls', `${src}; return labelAt;`) as (els: Record<string, unknown>) => (x: number, y: number) => string | null;
  const el = (opacity: string, z: number, rect: {left: number; right: number; top: number; bottom: number}) => ({
    style: {opacity, zIndex: String(z)},
    firstChild: {getBoundingClientRect: () => rect},
  });

  it('탭 좌표의 라벨을 찾고(10px 여유), 겹치면 위(z 큰) 라벨, 흐린 라벨은 제외', () => {
    const labelAt = make({
      '1': el('1', 900, {left: 100, right: 200, top: 300, bottom: 336}),
      '2': el('0.9', 950, {left: 150, right: 260, top: 310, bottom: 346}),
      '3': el('0.2', 999, {left: 0, right: 400, top: 0, bottom: 800}),
    });
    expect(labelAt(120, 320)).toBe('1');
    expect(labelAt(170, 320)).toBe('2');
    expect(labelAt(95, 295)).toBe('1');
    expect(labelAt(50, 100)).toBeNull();
  });

  it('라벨을 탭하면 이동 대신 label 메시지, 아니면 그 방향으로 이동', () => {
    expect(html).toContain("if (hit !== null) { post({type: 'label', id: Number(hit)}); } else { stepToward(t.clientX); }");
    // 라벨은 여전히 터치를 받지 않아 어디서 시작해도 드래그가 된다
    expect(html).toContain('#labels{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none');
  });
});

describe('화면 도구 숨기기', () => {
  it('누르면 숨김/보이기를 바꾸고, 상태에 맞는 접근성 이름을 쓴다', () => {
    const onChange = jest.fn();
    const r = render(<ArControlsToggle hidden={false} onChange={onChange} top={100} />);
    const btn = r.root.find(n => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function');
    expect(btn.props.accessibilityLabel).toBe('화면 도구 숨기기');
    act(() => btn.props.onPress());
    expect(onChange).toHaveBeenCalledWith(true);
    act(() => r.update(<ArControlsToggle hidden onChange={onChange} top={100} />));
    expect(r.root.find(n => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function').props.accessibilityLabel).toBe('화면 도구 보이기');
  });

  it('숨김 상태는 AR 현장·AR 가상이 같은 저장소 값을 쓴다', () => {
    expect(useAppStore.getState().arControlsHidden).toBe(false);
    act(() => useAppStore.getState().setArControlsHidden(true));
    expect(useAppStore.getState().arControlsHidden).toBe(true);
    act(() => useAppStore.getState().setArControlsHidden(false));
  });
});
