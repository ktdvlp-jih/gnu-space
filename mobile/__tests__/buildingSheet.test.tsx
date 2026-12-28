import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {BuildingSheet} from '../src/components/BuildingSheet';
import {apiClient} from '../src/api/client';
import type {BuildingSummary} from '../src/types/building';

jest.mock('../src/config/naver', () => ({NAVER_PANORAMA_ENABLED: true}));

const building: BuildingSummary = {
  id: 2, legacyBuildNum: 2, name: '도서관', latitude: 35.15, longitude: 128.09, college: '본부', wifi: true, imageUrl: null,
};
const info = {
  note: null,
  source: 'gnu-campusmap',
  collectedAt: '2026-11-30',
  floors: [
    {label: '1층', floorMin: 1, floorMax: 1, items: ['인포메이션 데스크']},
    {label: '2층', floorMin: 2, floorMax: 2, items: ['열람실', '자료실']},
  ],
};

const flush = () =>
  act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
  });

async function render(props: Partial<React.ComponentProps<typeof BuildingSheet>> = {}) {
  jest.spyOn(apiClient, 'get').mockResolvedValue({data: info} as never);
  const client = new QueryClient({defaultOptions: {queries: {retry: false, gcTime: Infinity}}});
  const handlers = {onClose: jest.fn(), onOpenDetail: jest.fn(), onRoute: jest.fn(), onOpenAr: jest.fn()};
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <BuildingSheet building={building} top={100} bottom={110} {...handlers} {...props} />
      </QueryClientProvider>,
    );
  });
  // 공통 시트는 머리 부분 높이를 잰 뒤에 시트를 띄운다 — 테스트 렌더러에는 배치가 없어 직접 알려 준다
  act(() => {
    r.root.findAll(n => typeof n.props.onLayout === 'function').forEach(n => n.props.onLayout({nativeEvent: {layout: {height: 200, width: 360, x: 0, y: 0}}}));
  });
  await flush();
  await flush();
  return {r, handlers, client};
}

/** 화면의 모든 글자(트리 전체를 JSON 으로 만들면 목록의 요소 참조가 순환한다) */
const text = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAllByType(Text)
    .map(n => [n.props.children].flat(3).filter(c => typeof c === 'string' || typeof c === 'number').join(''))
    .join('|');
const press = (r: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const node = r.root.findAll(
    n => typeof n.props.onPress === 'function' && (n.props.accessibilityLabel === label || n.findAll(c => c.props.children === label).length > 0),
  );
  act(() => node[node.length - 1].props.onPress());
};

describe('BuildingSheet', () => {
  afterEach(() => jest.restoreAllMocks());

  it('머리에 건물명·동·편의시설·길찾기/AR, 목록에 첫 층 시설과 출처·상세 보기', async () => {
    const {r, client} = await render();
    const t = text(r);
    for (const s of ['도서관', '2', '와이파이', '길찾기', 'AR로 보기', '층별 안내', '인포메이션 데스크', '상세 보기', '2026-11-30']) {
      expect(t).toContain(s);
    }
    expect(t).not.toContain('열람실');
    act(() => r.unmount());
    client.clear();
  });

  it('층 칩을 누르면 그 층의 시설로 바뀌고, 버튼들이 각자의 동작을 부른다', async () => {
    const {r, handlers, client} = await render();
    press(r, '2층');
    expect(text(r)).toContain('열람실');
    expect(text(r)).not.toContain('인포메이션 데스크');
    press(r, '길찾기');
    press(r, 'AR로 보기');
    press(r, '상세 보기');
    press(r, '건물 정보 닫기');
    expect(handlers.onRoute).toHaveBeenCalledTimes(1);
    expect(handlers.onOpenAr).toHaveBeenCalledTimes(1);
    expect(handlers.onOpenDetail).toHaveBeenCalledTimes(1);
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
    act(() => r.unmount());
    client.clear();
  });

  // 바닥 시트는 한 번에 하나(지도·AR 현장·AR 가상 공통 규칙)를 위한 부분
  it('"‹ 주변 건물 N개" 를 누르면 닫히기 시작을 먼저 알리고(가려 둔 목록을 바로 보이게) 닫힌다 — ✕ 도 같다', async () => {
    const calls: string[] = [];
    const {r, client} = await render({
      backLabel: '주변 건물 52개',
      onClosing: () => calls.push('closing'),
      onClose: () => calls.push('close'),
    });
    expect(text(r)).toContain('주변 건물 52개');
    press(r, '주변 건물 52개 목록으로 돌아가기');
    expect(calls).toEqual(['closing', 'close']);
    press(r, '건물 정보 닫기');
    expect(calls).toEqual(['closing', 'close', 'closing', 'close']);
    act(() => r.unmount());
    client.clear();
  });

  it('돌아갈 목록이 없으면(AR 현장) 뒤로 줄을 그리지 않는다', async () => {
    const {r, client} = await render();
    expect(r.root.findAll(n => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.endsWith('목록으로 돌아가기'))).toHaveLength(0);
    act(() => r.unmount());
    client.clear();
  });

  it('AR 화면(secondary="detail")은 두 번째 버튼이 AR로 보기 대신 상세 보기다', async () => {
    const {r, handlers, client} = await render({secondary: 'detail'});
    expect(text(r)).not.toContain('AR로 보기');
    const detail = r.root.findAll(n => typeof n.props.onPress === 'function' && n.findAll(c => c.props.children === '상세 보기').length > 0);
    act(() => detail[0].props.onPress()); // 머리의 버튼(목록 아래의 상세 보기와 같은 동작)
    expect(handlers.onOpenDetail).toHaveBeenCalledTimes(1);
    expect(handlers.onOpenAr).not.toHaveBeenCalled();
    act(() => r.unmount());
    client.clear();
  });

  it('아래로 밀면 닫히지 않고 미니(제목 줄)까지만 내려간다 — 처음엔 기본 단계, 단계는 미니 < 기본 < 전체', async () => {
    const {r, handlers, client} = await render();
    const sheet = r.root.find(n => Array.isArray(n.props.snapPoints));
    expect(sheet.props.enablePanDownToClose).toBe(false);
    expect(sheet.props.index).toBe(1);
    const [mini, basic, full] = sheet.props.snapPoints;
    expect(mini).toBeLessThan(basic);
    expect(full).toBe('100%');
    expect(handlers.onClose).not.toHaveBeenCalled();
    act(() => r.unmount());
    client.clear();
  });

  // 앞 테스트들이 잰 머리 높이(와이파이 있음)를 다시 쓰지 않도록, 처음 보는 모양(와이파이 없음)의 건물로 잰다
  const noWifi = {...building, id: 3, wifi: false};
  it('층별 안내 목록은 시트가 다 올라온 뒤에 그린다(띄우는 순간의 일을 줄여 빨리 올라오게) — 데이터는 바로 받기 시작', async () => {
    const get = jest.spyOn(apiClient, 'get').mockResolvedValue({data: info} as never);
    const client = new QueryClient({defaultOptions: {queries: {retry: false, gcTime: Infinity}}});
    const handlers = {onClose: jest.fn(), onOpenDetail: jest.fn(), onRoute: jest.fn(), onOpenAr: jest.fn()};
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(
        <QueryClientProvider client={client}>
          <BuildingSheet building={noWifi} top={100} bottom={110} {...handlers} />
        </QueryClientProvider>,
      );
    });
    // 아직 시트를 띄우기 전(머리 높이를 재는 중): 목록은 없지만 층 정보 요청은 이미 나갔다
    expect(text(r)).not.toContain('층별 안내');
    expect(get).toHaveBeenCalled();
    act(() => {
      r.root.findAll(n => typeof n.props.onLayout === 'function').forEach(n => n.props.onLayout({nativeEvent: {layout: {height: 200, width: 360, x: 0, y: 0}}}));
    });
    await flush();
    expect(text(r)).toContain('층별 안내'); // 목 시트는 띄우자마자 다 올라온 것으로 친다(onChange)
    act(() => r.unmount());
    client.clear();
  });
});

