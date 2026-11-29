import {
  buildPanoramaHtml,
  buildSetPositionScript,
  isPanoramaAvailable,
  isValidClientId,
  panToAzimuth,
  parsePanoramaMessage,
} from '../src/lib/panorama';
import {computeOverlays, containingLabel} from '../src/lib/arOverlay';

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

describe('computeOverlays', () => {
  const nearby = [
    {id: 1, name: '북쪽 건물', latitude: 35.1542, longitude: 128.0986, college: '인문대학', distanceMeters: 111},
    {id: 2, name: '동쪽 건물', latitude: 35.1532, longitude: 128.0997, college: null, distanceMeters: 100},
  ];
  const pos = {latitude: 35.1532, longitude: 128.0986};

  it('위치나 목록이 없으면 빈 배열', () => {
    expect(computeOverlays(null, nearby, 0, 400)).toEqual([]);
    expect(computeOverlays(pos, undefined, 0, 400)).toEqual([]);
  });
  it('북쪽을 보면 북쪽 건물이 화면 중앙, 동쪽 건물은 오른쪽', () => {
    const m = computeOverlays(pos, nearby, 0, 400);
    const north = m.find(x => x.id === 1)!;
    const east = m.find(x => x.id === 2)!;
    expect(Math.abs(north.x - 200)).toBeLessThan(5);
    expect(east.x).toBeGreaterThan(north.x);
  });
  it('동쪽(90°)을 보면 동쪽 건물이 중앙으로 온다', () => {
    const east = computeOverlays(pos, nearby, 90, 400).find(x => x.id === 2)!;
    expect(Math.abs(east.x - 200)).toBeLessThan(5);
  });
  it('단과대학 색을 쓰고 없으면 기본색', () => {
    const m = computeOverlays(pos, nearby, 0, 400);
    expect(m.find(x => x.id === 1)!.color).toBe('#FF9800');
    expect(m.find(x => x.id === 2)!.color).toBe('#4CAF50');
  });

  it('가로로 겹치는 마커는 다른 줄로 분산하고 가까운 건물이 기본 줄을 차지한다', () => {
    const close = {id: 10, name: 'A', latitude: 35.1535, longitude: 128.0986, college: null, distanceMeters: 30};
    const far = {id: 11, name: 'B', latitude: 35.1545, longitude: 128.0986, college: null, distanceMeters: 140};
    const m = computeOverlays(pos, [far, close], 0, 400);
    expect(m.find(x => x.id === 10)!.row).toBe(0);
    expect(m.find(x => x.id === 11)!.row).toBe(1);
  });
  it('멀리 떨어진 마커는 같은 줄을 쓴다', () => {
    const m = computeOverlays(pos, nearby, 0, 400);
    expect(m.every(x => x.row === 0)).toBe(true);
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
