import {
  buildOriginWhitelist,
  buildPanoramaHtml,
  originOf,
  shouldAllowNavigation,
  buildSetPositionScript,
  isPanoramaAvailable,
  isValidClientId,
  panToAzimuth,
  parsePanoramaMessage,
} from '../src/lib/panorama';
import {containingLabel} from '../src/lib/arOverlay';

describe('panorama 메시지', () => {
  it('유효한 메시지를 해석한다', () => {
    expect(parsePanoramaMessage('{"type":"ready"}')).toEqual({type: 'ready'});
    expect(parsePanoramaMessage('{"type":"pov","pan":10,"tilt":1,"fov":100}')).toEqual({
      type: 'pov', pan: 10, tilt: 1, fov: 100,
    });
    expect(parsePanoramaMessage('{"type":"status","status":"OK"}')).toEqual({type: 'status', status: 'OK'});
  });
  it('깨지거나 형식이 틀린 메시지는 null', () => {
    expect(parsePanoramaMessage('not json')).toBeNull();
    expect(parsePanoramaMessage('{"type":"pov","pan":"x"}')).toBeNull();
    expect(parsePanoramaMessage('{"type":"evil"}')).toBeNull();
    expect(parsePanoramaMessage('null')).toBeNull();
  });
  it('커버리지 판정과 방위 정규화', () => {
    expect(isPanoramaAvailable('OK')).toBe(true);
    expect(isPanoramaAvailable('ZERO_RESULTS')).toBe(false);
    expect(panToAzimuth(-90)).toBe(270);
    expect(panToAzimuth(450)).toBe(90);
  });
});

describe('panorama HTML', () => {
  it('유효한 키로 파노라마 서브모듈 스크립트를 만든다', () => {
    const html = buildPanoramaHtml('abcd1234', 35.15, 128.09)!;
    expect(html).toContain('submodules=panorama');
    expect(html).toContain('ncpKeyId=abcd1234');
    expect(html).toContain('new naver.maps.LatLng(35.15, 128.09)');
  });
  it('키 형식이 이상하거나 좌표가 NaN 이면 HTML 을 만들지 않는다(주입 방지)', () => {
    expect(isValidClientId('a"><script>alert(1)</script>')).toBe(false);
    expect(buildPanoramaHtml('a"><script>', 1, 2)).toBeNull();
    expect(buildPanoramaHtml('abcd1234', NaN, 2)).toBeNull();
    expect(buildPanoramaHtml('', 1, 2)).toBeNull();
  });
  it('위치 이동 스크립트는 NaN 을 거부한다', () => {
    expect(buildSetPositionScript(1, 2)).toContain('__setPos(1, 2)');
    expect(buildSetPositionScript(NaN, 2)).toBe('true;');
  });
});

describe('containingLabel', () => {
  it('없으면 null, 근사 외곽이면 "부근", 실제 도면이면 "내부"', () => {
    expect(containingLabel(undefined)).toBeNull();
    expect(containingLabel([])).toBeNull();
    expect(containingLabel([{name: '도서관', footprintSource: 'approx-buffer-20m'}])).toBe('도서관 부근');
    expect(containingLabel([{name: '도서관', footprintSource: 'survey'}])).toBe('도서관 내부');
  });
});

describe('WebView 이동 제한 (localhost 사이트가 Safari 로 열리는 증상 방지)', () => {
  it('baseUrl 이 http://localhost 이면 화이트리스트에 그 origin 이 들어간다', () => {
    expect(buildOriginWhitelist('http://localhost')).toEqual(['https://*', 'http://localhost*']);
    expect(buildOriginWhitelist('http://localhost:3000/path')).toEqual(['https://*', 'http://localhost:3000*']);
  });
  it('https baseUrl 이나 없음은 https 만', () => {
    expect(buildOriginWhitelist('https://example.com/x')).toEqual(['https://*']);
    expect(buildOriginWhitelist(undefined)).toEqual(['https://*']);
  });
  it('origin 추출', () => {
    expect(originOf('http://127.0.0.1:8080/a?b=1')).toBe('http://127.0.0.1:8080');
    expect(originOf('not a url')).toBeNull();
  });
  it('허용: about:blank·data·https·baseUrl origin / 차단: 그 밖의 http·custom scheme', () => {
    const base = 'http://localhost';
    expect(shouldAllowNavigation('about:blank', base)).toBe(true);
    expect(shouldAllowNavigation('data:text/html,x', base)).toBe(true);
    expect(shouldAllowNavigation('https://oapi.map.naver.com/openapi/v3/maps.js', base)).toBe(true);
    expect(shouldAllowNavigation('http://localhost/', base)).toBe(true);
    expect(shouldAllowNavigation('http://evil.example.com/', base)).toBe(false);
    expect(shouldAllowNavigation('myapp://deeplink', base)).toBe(false);
    expect(shouldAllowNavigation('http://localhost/', undefined)).toBe(false);
  });
});

describe('거리뷰 위치 메시지', () => {
  it('position 메시지를 파싱하고 범위·타입 오류는 무시한다', () => {
    expect(parsePanoramaMessage('{"type":"position","lat":35.15,"lon":128.09}')).toEqual({type: 'position', lat: 35.15, lon: 128.09});
    expect(parsePanoramaMessage('{"type":"position","lat":"x","lon":1}')).toBeNull();
    expect(parsePanoramaMessage('{"type":"position","lat":95,"lon":1}')).toBeNull();
  });
});
