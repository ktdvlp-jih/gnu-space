/**
 * 건물 사진 URL 의 크기 변형. 기존 데이터는 Flickr 75px 정사각 썸네일(`_s.jpg`)이라 카드·대표 사진에서 흐리다.
 * Flickr 크기 접미사 규칙(_q 150 정사각, _z 640, _b 1024)으로 더 큰 사진을 요청한다. 다른 주소는 그대로 둔다.
 * 큰 사진이 없으면(404) 화면이 원래 주소로 되돌린다.
 */
export function photoUrl(url: string | null | undefined, size: 'thumb' | 'large'): string | null {
  if (!url) {
    return null;
  }
  const m = /^(https:\/\/[^?#]*staticflickr\.com\/[^?#]+)_s\.jpg$/.exec(url);
  if (!m) {
    return url;
  }
  return `${m[1]}${size === 'thumb' ? '_q' : '_b'}.jpg`;
}
