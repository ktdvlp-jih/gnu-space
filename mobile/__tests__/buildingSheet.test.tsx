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
});
