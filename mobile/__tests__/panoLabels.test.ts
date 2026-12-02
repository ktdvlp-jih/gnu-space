import {buildPanoramaHtml, buildSetLabelsScript} from '../src/lib/panorama';

describe('거리뷰 안 라벨', () => {
  it('페이지 스크립트의 색 검사 정규식이 그대로 들어간다(템플릿 이스케이프 확인)', () => {
    const html = buildPanoramaHtml('abcd1234', 35.15, 128.09)!;
    expect(html).toContain('/^rgba?\\([0-9., ]+\\)$|^#[0-9a-fA-F]{3,8}$/');
    const m = /\/\^rgba\?.*?\$\//.exec(html)!;
    // eslint-disable-next-line no-new-func
    const re = new Function(`return ${m[0]}`)() as RegExp;
    expect(re.test('rgba(29,78,216,0.950)')).toBe(true);
    expect(re.test('#1d4ed8')).toBe(true);
    expect(re.test('red;background:url(x)')).toBe(false);
  });

  it('드래그 중 방위를 읽는 matrix3d 정규식이 괄호까지 그대로 들어간다', () => {
    const html = buildPanoramaHtml('abcd1234', 35.15, 128.09)!;
    const m = /\/matrix3d.*?\/\.exec/.exec(html)!;
    // eslint-disable-next-line no-new-func
    const re = new Function(`return ${m[0].replace(/\.exec$/, '')}`)() as RegExp;
    const v = re.exec('matrix3d(-1.663, -0.359, -1.051, 0, 0, 1.892, -0.647, 0, 1.111, -0.538, -1.574, 0, 1, 2, 3, 1)')![1].split(',').map(Number);
    expect(v).toHaveLength(16);
    expect((Math.atan2(v[8], v[0]) * 180) / Math.PI).toBeCloseTo(146.25, 1);
  });

  it('라벨 목록은 문자열 한 개로 감싸 보내 코드로 실행되지 않는다', () => {
    const s = buildSetLabelsScript({
      band: {top: 100, bottom: 500},
      maxCount: 8,
      items: [{id: 1, bearing: 10, name: '"); alert(1); ("', dist: '85m', distM: 85, t: 0.5, bg: '#1d4ed8', scale: 1, z: 900, pinned: false}],
    });
    const arg = /__setLabels\((".*")\); true;$/.exec(s)![1];
    const parsed = JSON.parse(JSON.parse(arg));
    expect(parsed.items[0].name).toBe('"); alert(1); ("');
  });
});
