/**
 * 공통 시트의 미니 단계(peek) — 건물 시트가 아래로 밀려도 닫히지 않고 제목 줄만 남기는 단계.
 * 목 시트(jest.setup)의 snapToIndex 는 onAnimate 를 부르므로 onIndexChange 로 단계 이동을 본다.
 */
import React, {createRef} from 'react';
import {Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {CampusSheet, type CampusSheetHandle} from '../src/ui/CampusSheet';

function render(peek: number | null | undefined, onIndexChange = jest.fn()) {
  const ref = createRef<CampusSheetHandle>();
  const el = (p: number | null | undefined) => (
    <CampusSheet ref={ref} top={100} bottom={100} header={<Text>머리</Text>} expanded="full" peek={p} initialIndex={p === undefined ? 0 : 1} closable panDownToClose={false} onIndexChange={onIndexChange}>
      <Text>내용</Text>
    </CampusSheet>
  );
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(el(peek));
  });
  const layout = () =>
    act(() => {
      r.root.findAll(n => typeof n.props.onLayout === 'function').forEach(n => n.props.onLayout({nativeEvent: {layout: {height: 160, width: 360, x: 0, y: 0}}}));
    });
  layout();
  const sheet = () => r.root.findAll(n => Array.isArray(n.props.snapPoints))[0];
  return {r, ref, sheet, onIndexChange, setPeek: (p: number | null) => act(() => r.update(el(p)))};
}

describe('CampusSheet — 미니 단계(peek)', () => {
  it('미니 높이를 잴 때까지(peek=null) 시트를 띄우지 않는다 — 띄운 뒤 단계 번호가 바뀌지 않게', () => {
    const {r, sheet, setPeek} = render(null);
    expect(sheet()).toBeUndefined();
    setPeek(90);
    expect(sheet().props.snapPoints).toEqual([90, 160, '100%']);
    expect(sheet().props.enablePanDownToClose).toBe(false);
    act(() => r.unmount());
  });

  it('손잡이 탭(toggle)은 기본 ↔ 전체만 오가고, 미니에서 누르면 기본으로 — 미니로는 밀어서만 내려간다', () => {
    const {r, ref, onIndexChange} = render(90);
    act(() => ref.current!.toggle()); // 기본(1) → 전체(2)
    act(() => ref.current!.toggle()); // 전체(2) → 기본(1)
    act(() => ref.current!.collapse()); // → 미니(0)
    act(() => ref.current!.toggle()); // 미니(0) → 기본(1)
    expect(onIndexChange.mock.calls.map(c => c[0])).toEqual([2, 1, 0, 1]);
    expect(onIndexChange).toHaveBeenCalledWith(0, 90);
    act(() => r.unmount());
  });

  it('미니 단계가 없으면 예전처럼 접힘 → 펼침 → 접힘', () => {
    const {r, ref, onIndexChange, sheet} = render(undefined);
    expect(sheet().props.snapPoints).toEqual([160, '100%']);
    act(() => ref.current!.toggle());
    act(() => ref.current!.toggle());
    expect(onIndexChange.mock.calls.map(c => c[0])).toEqual([1, 0]);
    act(() => r.unmount());
  });

  it('measureKey 가 같으면 두 번째부터 재지 않고 바로 띄운다(건물을 누를 때마다 재는 시간 생략)', () => {
    const el = <CampusSheet top={100} bottom={100} header={<Text>머리</Text>} expanded="full" measureKey="test:shape"><Text>내용</Text></CampusSheet>;
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(el);
    });
    expect(r.root.findAll(n => Array.isArray(n.props.snapPoints))).toHaveLength(0); // 처음엔 재야 한다
    act(() => {
      r.root.findAll(n => typeof n.props.onLayout === 'function').forEach(n => n.props.onLayout({nativeEvent: {layout: {height: 150, width: 360, x: 0, y: 0}}}));
    });
    act(() => r.unmount());
    act(() => {
      r = ReactTestRenderer.create(el);
    });
    expect(r.root.findAll(n => Array.isArray(n.props.snapPoints))[0].props.snapPoints).toEqual([150, '100%']);
    act(() => r.unmount());
  });

  it('처음 띄운 애니메이션이 끝나면 onOpened 를 한 번 부르고, 그 뒤 끌기용 스프링으로 바꾼다', () => {
    const onOpened = jest.fn();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <CampusSheet top={100} bottom={100} header={<Text>머리</Text>} expanded="full" measureKey="test:open" onOpened={onOpened}>
          <Text>내용</Text>
        </CampusSheet>,
      );
    });
    act(() => {
      r.root.findAll(n => typeof n.props.onLayout === 'function').forEach(n => n.props.onLayout({nativeEvent: {layout: {height: 150, width: 360, x: 0, y: 0}}}));
    });
    // 목 시트는 띄우자마자 도착(onChange)한 것으로 친다
    expect(onOpened).toHaveBeenCalledTimes(1);
    const sheet = r.root.findAll(n => Array.isArray(n.props.snapPoints))[0];
    expect(sheet.props.animationConfigs.stiffness).toBe(361);
    act(() => sheet.props.onChange(1));
    expect(onOpened).toHaveBeenCalledTimes(1);
    act(() => r.unmount());
  });
});

