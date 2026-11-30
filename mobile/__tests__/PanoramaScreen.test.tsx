import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {PanoramaScreen} from '../src/screens/PanoramaScreen';
import {useAppStore} from '../src/store/useAppStore';

jest.mock('../src/config/naver', () => ({
  NAVER_CLIENT_ID: 'abcd1234',
  NAVER_WEB_URL: undefined,
  NAVER_PANORAMA_ENABLED: true,
}));
jest.mock('../src/hooks/useBuildings', () => ({
  useBuilding: () => ({
    data: {id: 1, name: '도서관', latitude: 35.153, longitude: 128.098},
    isLoading: false,
  }),
}));

const props = {
  route: {params: {buildingId: 1}},
  navigation: {goBack: jest.fn()},
} as unknown as React.ComponentProps<typeof PanoramaScreen>;

function render() {
  let r!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    r = ReactTestRenderer.create(<PanoramaScreen {...props} />);
  });
  return r;
}
const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => (n.type as unknown) === 'Text').map(n => String(n.props.children));
const hasWebView = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => typeof n.props.source === 'object' && n.props.source?.html).length > 0;

describe('PanoramaScreen (네이버 약관 준수)', () => {
  beforeEach(() => useAppStore.setState({panoramaConsent: false}));

  it('동의 전에는 거리뷰(WebView)를 로드하지 않고 안내를 보여 준다', () => {
    const r = render();
    expect(hasWebView(r)).toBe(false);
    expect(texts(r).join(' ')).toContain('네이버에 제공');
  });

  it('동의하면 WebView 가 로드되고 출처(NAVER)를 표시한다', () => {
    const r = render();
    const agree = r.root.findAll(n => n.props.accessibilityRole === 'button' && n.props.onPress)[0];
    ReactTestRenderer.act(() => agree.props.onPress());
    expect(useAppStore.getState().panoramaConsent).toBe(true);
    expect(hasWebView(r)).toBe(true);
    expect(texts(r).join(' ')).toContain('NAVER');
  });

  it('이미 동의한 상태면 안내 없이 바로 표시한다', () => {
    useAppStore.setState({panoramaConsent: true});
    expect(hasWebView(render())).toBe(true);
  });
});
