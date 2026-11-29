/**
 * 네이버 지도 JS API v3 파노라마(거리뷰) 브리지 — WebView 안에서 실행되는 HTML 과 메시지 파서.
 *
 * ⚠ 실제 Client ID 로 실행해 보지 못했다(키 미발급). 아래 가정은 공식 문서 기반이지만 미확인:
 *   - 스크립트 키 파라미터명 `ncpKeyId`(구버전 `ncpClientId`)
 *   - 인증 실패 콜백 `window.navermap_authFailure`
 *   - `pano_status` 의 정상 값 'OK'
 *   - `pov.pan` 이 북쪽 0° 기준 시계방향
 *  틀려도 앱은 "거리뷰 사용 불가 → 시뮬레이션 배경"으로 안전하게 폴백한다.
 */
export const NAVER_SCRIPT_KEY_PARAM = 'ncpKeyId';
/** pov.pan → 방위각 보정값(도). 실측 후 필요하면 조정한다. */
export const PAN_TO_AZIMUTH_OFFSET = 0;

const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{4,64}$/;

export function isValidClientId(id: string | undefined | null): id is string {
  return !!id && CLIENT_ID_PATTERN.test(id);
}

export type PanoramaMessage =
  | {type: 'ready'}
  | {type: 'status'; status: string}
  | {type: 'pov'; pan: number; tilt: number; fov: number}
  | {type: 'authFailed'}
  | {type: 'error'};

export function parsePanoramaMessage(raw: string): PanoramaMessage | null {
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof m !== 'object' || m === null) {
    return null;
  }
  const o = m as Record<string, unknown>;
  switch (o.type) {
    case 'ready':
    case 'authFailed':
    case 'error':
      return {type: o.type};
    case 'status':
      return typeof o.status === 'string' ? {type: 'status', status: o.status} : null;
    case 'pov':
      return typeof o.pan === 'number' && typeof o.tilt === 'number' && typeof o.fov === 'number'
        ? {type: 'pov', pan: o.pan, tilt: o.tilt, fov: o.fov}
        : null;
    default:
      return null;
  }
}

/** 파노라마가 실제로 표시 가능한 상태인가 (커버리지가 없으면 false) */
export function isPanoramaAvailable(status: string): boolean {
  return status.toUpperCase() === 'OK';
}

/** 0~360 으로 정규화한 방위각 */
export function panToAzimuth(pan: number): number {
  return (((pan + PAN_TO_AZIMUTH_OFFSET) % 360) + 360) % 360;
}

/** 위치 이동용 스크립트(WebView.injectJavaScript) */
export function buildSetPositionScript(lat: number, lon: number): string {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return 'true;';
  }
  return `window.__setPos && window.__setPos(${lat}, ${lon}); true;`;
}

/** clientId 가 유효하지 않으면 null (HTML/스크립트 주입 방지) */
export function buildPanoramaHtml(
  clientId: string,
  lat: number,
  lon: number,
): string | null {
  if (!isValidClientId(clientId) || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body,#pano{margin:0;padding:0;width:100%;height:100%;background:#000}</style>
</head><body><div id="pano"></div>
<script>
function post(m){ if(window.ReactNativeWebView){ window.ReactNativeWebView.postMessage(JSON.stringify(m)); } }
window.navermap_authFailure = function(){ post({type:'authFailed'}); };
window.onerror = function(){ post({type:'error'}); };
function init(){
  var pano = new naver.maps.Panorama('pano', {
    position: new naver.maps.LatLng(${lat}, ${lon}),
    pov: {pan: 0, tilt: 0, fov: 100}
  });
  window.__setPos = function(la, lo){ pano.setPosition(new naver.maps.LatLng(la, lo)); };
  naver.maps.Event.addListener(pano, 'pano_status', function(s){ post({type:'status', status:String(s)}); });
  naver.maps.Event.addListener(pano, 'pov_changed', function(){
    var p = pano.getPov(); post({type:'pov', pan:p.pan, tilt:p.tilt, fov:p.fov});
  });
  post({type:'ready'});
}
</script>
<script src="https://oapi.map.naver.com/openapi/v3/maps.js?${NAVER_SCRIPT_KEY_PARAM}=${encodeURIComponent(clientId)}&submodules=panorama"
  onload="init()" onerror="post({type:'error'})"></script>
</body></html>`;
}
