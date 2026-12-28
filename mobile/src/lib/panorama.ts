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
import {FOV_ADJUST_MAX, FOV_MAX, FOV_MIN, PANORAMA_DEFAULT_FOV, PANORAMA_FOV_LONG_EDGE_BASIS} from '../config/ar';
import {FADE_START, FAR_OPACITY, HYST_DEG, HYST_METERS, KEEP_BONUS_METERS} from './arOverlay';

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
  | {type: 'position'; lat: number; lon: number}
  | {type: 'step'}
  /** 거리뷰 안 라벨을 눌렀다(건물 id) */
  | {type: 'label'; id: number}
  | {type: 'authFailed'}
  | {type: 'error'; detail?: string};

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
    case 'step':
      return {type: o.type};
    case 'error':
      // 원인 진단용 문자열(길이 제한). 문자열이 아니면 무시한다.
      return {type: 'error', detail: typeof o.detail === 'string' ? o.detail.slice(0, 200) : undefined};
    case 'status':
      return typeof o.status === 'string' ? {type: 'status', status: o.status} : null;
    case 'pov':
      return typeof o.pan === 'number' && typeof o.tilt === 'number' && typeof o.fov === 'number'
        ? {type: 'pov', pan: o.pan, tilt: o.tilt, fov: o.fov}
        : null;
    case 'label':
      return typeof o.id === 'number' && Number.isInteger(o.id) && o.id > 0 ? {type: 'label', id: o.id} : null;
    case 'position':
      return typeof o.lat === 'number' && typeof o.lon === 'number' && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180
        ? {type: 'position', lat: o.lat, lon: o.lon}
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

/** 시점을 방위각(0~360)으로 돌리는 스크립트. panToAzimuth 의 역변환이며 -180..180 으로 맞춘다. */
export function buildSetAzimuthScript(azimuth: number): string {
  if (!Number.isFinite(azimuth)) {
    return 'true;';
  }
  const pan = ((((azimuth - PAN_TO_AZIMUTH_OFFSET) % 360) + 540) % 360) - 180;
  return `window.__setPan && window.__setPan(${pan}); true;`;
}

/** 거리뷰 페이지로 보내는 라벨 후보 한 건(보일지·위치는 페이지가 매 프레임 정한다) */
export interface PanoLabel {
  id: number;
  /** 건물 방위(0~360, 북쪽 기준) — 현재 위치에서 */
  bearing: number;
  name: string;
  /** 거리 글자(예: 85m) */
  dist: string;
  /** 거리(m) — 가까운 순 정렬 */
  distM: number;
  /** 거리/상한 0~1 — 가까울수록 아래에 놓는다 */
  t: number;
  /** 배경색 rgba()/#hex */
  bg: string;
  scale: number;
  z: number;
  pinned: boolean;
}

export interface PanoLabelSet {
  /** 라벨이 놓일 세로 구간(px) */
  band: {top: number; bottom: number};
  maxCount: number;
  /**
   * 거리 상한(m). 후보(items)는 상한 + HYST_METERS 까지 보내고, 상한 판정은 페이지가 한다 —
   * 이미 보이던 건물은 +HYST_METERS 까지 유지(히스테리시스). 목적지는 상한을 적용하지 않는다. 없으면 상한 없음.
   */
  maxDist?: number;
  items: PanoLabel[];
  /**
   * 시야각 환산 옵션. longEdge: pov.fov 를 화면 긴 변 기준으로 보고 가로 시야각으로 환산(lib/fov.ts),
   * adjust: 사용자가 고른 수동 보정(도). 없으면 페이지 기본값(config 의 기준 변, 보정 0)을 쓴다.
   */
  fov?: {longEdge: boolean; adjust: number};
}

/** 라벨 후보를 거리뷰 페이지로 보내는 스크립트. 문자열로 두 번 감싸 페이지에서 JSON.parse 한다(코드로 실행되지 않는다). */
export function buildSetLabelsScript(set: PanoLabelSet): string {
  return `window.__setLabels && window.__setLabels(${JSON.stringify(JSON.stringify(set))}); true;`;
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
<style>html,body,#pano{margin:0;padding:0;width:100%;height:100%;background:#000}
#labels{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;overflow:hidden;z-index:10}
.lb{position:absolute;left:0;top:0;height:44px;display:flex;flex-direction:column;align-items:center;will-change:transform,opacity;transition:opacity .25s linear}
.lb .p{height:36px;padding:0 14px;border-radius:999px;display:flex;align-items:center;gap:6px;white-space:nowrap;color:#fff;box-shadow:0 4px 12px rgba(11,40,90,.25);font:800 15px -apple-system,'Apple SD Gothic Neo',Roboto,sans-serif}
.lb .p.pin{border:2px solid #fff}
.lb .d{font-weight:700;font-size:13px}
.lb .s{width:2px;height:8px;background:#fff;opacity:.9}
</style>
</head><body><div id="pano"></div><div id="labels"></div>
<script>
function post(m){ if(window.ReactNativeWebView){ window.ReactNativeWebView.postMessage(JSON.stringify(m)); } }
window.navermap_authFailure = function(){ post({type:'authFailed'}); };
window.onerror = function(msg, src, line){ post({type:'error', detail:'js: ' + String(msg) + ' @' + String(src).slice(-40) + ':' + line}); };
// 건물 라벨. 앱은 반경 안 후보 전체(방위·거리·색)만 보내고, 어떤 건물이 보일지·위치·높이·겹침은
// 시점이 바뀌는 바로 그 순간 여기서 정한다 — 드래그하는 동안 새로 시야에 들어오는 건물도 같은 프레임에 나타난다.
var cands = [], band = {top: 120, bottom: 600}, maxCount = 8, maxDist = 1e9, labelEls = {}, pano = null, prevShown = {};
var LABEL_H = 44, GAP = 6;
var fovOpt = {longEdge: ${PANORAMA_FOV_LONG_EDGE_BASIS}, adjust: 0};
function wrap180(d){ return ((d % 360) + 540) % 360 - 180; }
// pov.fov → 화면 가로 반각(도). lib/fov.ts 의 panoramaHorizontalFov + applyFovAdjust 와 같은 계산이다(테스트로 대조).
// 렌더러가 초점거리를 긴 변 기준으로 잡으므로(스크립트 분석, 실기기 미검증) 세로 화면에서는 fov 보다 좁다.
function hHalf(fov){
  var f = (typeof fov === 'number' && isFinite(fov) && fov > 0 && fov < 179) ? fov : ${PANORAMA_DEFAULT_FOV};
  var w = window.innerWidth, h = window.innerHeight;
  if (fovOpt.longEdge && w > 0 && h > 0) { f = 2 * Math.atan(Math.tan(f * Math.PI / 360) * w / Math.max(w, h)) * 180 / Math.PI; }
  var adj = Math.max(-${FOV_ADJUST_MAX}, Math.min(${FOV_ADJUST_MAX}, fovOpt.adjust));
  return Math.max(${FOV_MIN}, Math.min(${FOV_MAX}, f + adj)) / 2;
}
// 드래그 중에는 getPov()·pov_changed 가 갱신되지 않는다(브라우저 측정: 0.8초 드래그 동안 값 고정).
// 대신 거리뷰를 그리는 정육면체 면(cube_face_0_*)의 CSS matrix3d 가 매 프레임 바뀐다. 그 회전각 θ 는
// 멈춰 있을 때 pan + (사진마다 다른 상수) 와 정확히 같아서(측정), 멈출 때마다 상수를 보정하고 매 프레임 θ 로 방위를 구한다.
// 거리뷰 내부 구조라 바뀔 수 있다 — 면을 못 찾으면 getPov() 로 돌아간다(그때는 드래그 중 갱신되지 않는다).
var faceOffset = null, dragging = false;
function faceTheta(){
  // 해상도 단계마다 면이 있다(cube_face_0_1, _0_2 …). 행렬이 걸린 면만 쓴다(단계 1 면은 변환이 없다 — iOS 측정).
  var els = document.querySelectorAll('#pano [class*="cube_face_0_"]'), m = null;
  for (var i = 0; i < els.length && !m; i++) { m = /matrix3d\\(([^)]+)\\)/.exec(els[i].style.transform || ''); }
  if (!m) { return null; }
  var v = m[1].split(',');
  var a = parseFloat(v[0]), c = parseFloat(v[8]);
  if (!isFinite(a) || !isFinite(c) || (a === 0 && c === 0)) { return null; }
  return Math.atan2(c, a) * 180 / Math.PI;
}
function calibrate(){
  if (!pano || dragging) { return; }
  var t = faceTheta();
  if (t !== null) { faceOffset = wrap180(t - pano.getPov().pan); }
}
function liveAzimuth(){
  var t = faceTheta();
  if (t !== null && faceOffset !== null) { return wrap180(t - faceOffset) + ${PAN_TO_AZIMUTH_OFFSET}; }
  return pano.getPov().pan + ${PAN_TO_AZIMUTH_OFFSET};
}
// 앱 computeOverlays(lib/arOverlay.ts)와 같은 규칙으로 보일 후보를 고른다(테스트로 대조).
// 이미 보이던 건물(prev)은 시야 +HYST_DEG°·거리 +HYST_METERS m 까지 유지하고 순위에서 KEEP_BONUS_METERS m 가깝게 본다.
// 실제 시야 안 건물이 먼저(시야 밖에 히스테리시스로만 남은 건물이 자리를 뺏지 않게), 목적지는 거리 상한·개수 상한에 밀리지 않는다.
function selectLabels(cs, az, half, maxD, maxN, prev){
  var vis = [];
  for (var i = 0; i < cs.length; i++) {
    var c = cs[i], rel = wrap180(c.bearing - az), a = Math.abs(rel), was = !!prev[c.id];
    if (a > half + (was ? ${HYST_DEG} : 0)) { continue; }
    if (!c.pinned && c.distM > maxD + (was ? ${HYST_METERS} : 0)) { continue; }
    vis.push({c: c, rel: rel, u: a / half, inView: a <= half ? 0 : 1, rank: c.distM - (was ? ${KEEP_BONUS_METERS} : 0)});
  }
  var order = function(a, b){ return a.inView - b.inView || a.rank - b.rank; };
  vis.sort(order);
  var chosen = vis.slice(0, maxN), pin = null;
  for (var j = 0; j < vis.length; j++) { if (vis[j].c.pinned && vis[j].inView === 0) { pin = vis[j]; break; } }
  if (pin && chosen.indexOf(pin) < 0) { chosen = chosen.slice(0, Math.max(0, maxN - 1)).concat([pin]); }
  // 배치 순서: 목적지 → 시야 안 가까운 순 → 시야 밖 잔류
  chosen.sort(function(a, b){ return (b.c.pinned ? 1 : 0) - (a.c.pinned ? 1 : 0) || order(a, b); });
  return chosen;
}
// 투명도: 시야 가장자리 페이드(u ${FADE_START}~1 에서 1→0) × 거리 투명도(가까움 1 → 상한 ${FAR_OPACITY})
function labelOpacity(u, t){
  var edge = u <= ${FADE_START} ? 1 : Math.max(0, 1 - (u - ${FADE_START}) / (1 - ${FADE_START}));
  return edge * (1 - (1 - ${FAR_OPACITY}) * Math.max(0, Math.min(1, t)));
}
function projX(rel, w, tanHalf){
  var d = Math.max(-85, Math.min(85, rel));
  return w / 2 + (w / 2) * Math.tan(d * Math.PI / 180) / tanHalf;
}
function placeLabels(az){
  if (!pano) { return; }
  var pov = pano.getPov();
  if (typeof az !== 'number') { az = liveAzimuth(); }
  var half = hHalf(pov.fov);
  var w = window.innerWidth, tanHalf = Math.tan(half * Math.PI / 180);
  // 1) 보일 후보(히스테리시스·목적지 포함)
  var chosen = selectLabels(cands, az, half, maxDist, maxCount, prevShown);
  // 2) 자리 잡기: 가까울수록 아래, 겹치면 위로, 구간을 넘으면 버린다. 위치는 매 프레임 즉시(사진과 함께 움직인다)
  var bandH = Math.max(0, band.bottom - band.top), placed = [], shown = {}, now = Date.now();
  for (var k = 0; k < chosen.length; k++) {
    var v = chosen[k], el = labelEls[v.c.id];
    if (!el) { continue; }
    var x = projX(v.rel, w, tanHalf);
    var sw = (v.c.w || 100) * v.c.scale, sh = LABEL_H * v.c.scale;
    var top = Math.min(Math.max(band.top, band.bottom - sh - (bandH - sh) * v.c.t), band.bottom - sh);
    var r = {l: x - sw / 2, r: x + sw / 2, t: top, b: top + sh}, guard = 0;
    while (guard < 20 && placed.some(function(o){ return o.l < r.r && o.r > r.l && o.t < r.b && o.b > r.t; })) {
      top -= sh + GAP; r = {l: r.l, r: r.r, t: top, b: top + sh}; guard++;
    }
    if (r.t < band.top || guard >= 20) { continue; }
    placed.push(r); shown[v.c.id] = true;
    el._y = r.t - (LABEL_H - sh) / 2; el._hideAt = null;
    // 투명도는 CSS transition(.25s)으로 나타나고 사라진다 — 위치는 즉시라 드래그가 늦어지지 않는다
    el.style.opacity = String(labelOpacity(v.u, v.c.t));
    el.style.transform = 'translate(' + (x - (v.c.w || 100) / 2).toFixed(1) + 'px,' + el._y.toFixed(1) + 'px) scale(' + v.c.scale + ')';
  }
  // 3) 빠진 라벨: 흐려지는 동안(.25s)에도 건물 방향을 따라 가로로 움직인다 — 제자리에 멈춘 채 흐려지면 사진과 따로 논다
  for (var ci = 0; ci < cands.length; ci++) {
    var cc = cands[ci], e = labelEls[cc.id];
    if (!e || shown[cc.id]) { continue; }
    if (e.style.opacity !== '0') { e.style.opacity = '0'; e._hideAt = now; }
    if (e._y != null && e._hideAt != null && now - e._hideAt < 400) {
      var ex = projX(wrap180(cc.bearing - az), w, tanHalf);
      e.style.transform = 'translate(' + (ex - (cc.w || 100) / 2).toFixed(1) + 'px,' + e._y.toFixed(1) + 'px) scale(' + cc.scale + ')';
    }
  }
  prevShown = shown;
}
function num(v, d){ return typeof v === 'number' && isFinite(v) ? v : d; }
window.__setLabels = function(json){
  var data; try { data = JSON.parse(json); } catch (e) { return; }
  if (!data || !Array.isArray(data.items)) { return; }
  if (data.band) { band = {top: num(data.band.top, 120), bottom: num(data.band.bottom, 600)}; }
  if (data.fov) { fovOpt = {longEdge: data.fov.longEdge !== false, adjust: num(data.fov.adjust, 0)}; }
  maxCount = Math.max(1, Math.min(20, num(data.maxCount, 8)));
  maxDist = Math.max(0, num(data.maxDist, 1e9));
  var root = document.getElementById('labels'), keep = {};
  cands = [];
  for (var i = 0; i < data.items.length && i < 60; i++) {
    var o = data.items[i]; if (!o || typeof o.id !== 'number') { continue; }
    var id = String(o.id), el = labelEls[id];
    if (!el) {
      el = document.createElement('div'); el.className = 'lb'; el.style.opacity = '0';
      var p = document.createElement('div'); p.className = 'p';
      var n = document.createElement('span'); var d = document.createElement('span'); d.className = 'd';
      p.appendChild(n); p.appendChild(d); el.appendChild(p);
      var s = document.createElement('div'); s.className = 's'; el.appendChild(s);
      root.appendChild(el); labelEls[id] = el;
    }
    // 글자는 textContent 로만 넣는다(HTML 로 해석하지 않는다)
    el.firstChild.firstChild.textContent = String(o.name || '');
    el.firstChild.lastChild.textContent = String(o.dist || '');
    el.firstChild.className = o.pinned ? 'p pin' : 'p';
    el.firstChild.style.background = /^rgba?\\([0-9., ]+\\)$|^#[0-9a-fA-F]{3,8}$/.test(o.bg) ? o.bg : '#1d4ed8';
    el.style.zIndex = String(Math.round(num(o.z, 0)));
    keep[id] = true;
    cands.push({id: id, bearing: num(o.bearing, 0), distM: num(o.distM, 0), t: Math.max(0, Math.min(1, num(o.t, 0))),
      scale: num(o.scale, 1), pinned: !!o.pinned, w: el.offsetWidth});
  }
  for (var k in labelEls) { if (!keep[k]) { root.removeChild(labelEls[k]); delete labelEls[k]; } }
  placeLabels();
};
// 탭한 자리의 라벨(건물 id). 라벨은 터치를 받지 않아(pointer-events:none) 어디서 시작해도 드래그가 되므로,
// 탭이 끝난 좌표로 직접 찾는다. 흐린(투명도 0.3 미만) 라벨은 제외하고, 겹치면 위(z 큰) 라벨. 움직이는 라벨이라 10px 여유.
function labelAt(x, y){
  var best = null, bestZ = -1;
  for (var id in labelEls) {
    var el = labelEls[id];
    if (!(parseFloat(el.style.opacity) >= 0.3)) { continue; }
    var r = el.firstChild.getBoundingClientRect(), z = parseInt(el.style.zIndex || '0', 10);
    if (x >= r.left - 10 && x <= r.right + 10 && y >= r.top - 10 && y <= r.bottom + 10 && z > bestZ) { best = id; bestZ = z; }
  }
  return best;
}
// 화면을 탭하면 그 방향으로 약 STEP_M 앞의 가장 가까운 거리뷰 지점으로 이동한다(드래그·두 손가락은 무시). 라벨을 탭하면 이동 대신 건물 상세.
var STEP_M = 18, touch = null;
function stepToward(clientX){
  if (!pano) { return; }
  var pov = pano.getPov(), ll = pano.getPosition(); if (!ll) { return; }
  var half = hHalf(pov.fov), w = window.innerWidth;
  var rel = Math.atan(((clientX - w / 2) / (w / 2)) * Math.tan(half * Math.PI / 180)) * 180 / Math.PI;
  var b = (pov.pan + ${PAN_TO_AZIMUTH_OFFSET} + rel) * Math.PI / 180, la = ll.lat(), lo = ll.lng();
  pano.setPosition(new naver.maps.LatLng(la + STEP_M * Math.cos(b) / 110574, lo + STEP_M * Math.sin(b) / (111320 * Math.cos(la * Math.PI / 180))));
  post({type: 'step'});
}
window.addEventListener('touchstart', function(e){
  dragging = true;
  var t = e.touches[0]; touch = e.touches.length === 1 ? {x: t.clientX, y: t.clientY, at: Date.now()} : null;
}, {passive: true, capture: true});
window.addEventListener('touchcancel', function(){ dragging = false; touch = null; }, {passive: true, capture: true});
window.addEventListener('touchend', function(e){
  var t = e.changedTouches[0];
  if (touch && Math.abs(t.clientX - touch.x) < 10 && Math.abs(t.clientY - touch.y) < 10 && Date.now() - touch.at < 350) {
    var hit = labelAt(t.clientX, t.clientY);
    if (hit !== null) { post({type: 'label', id: Number(hit)}); } else { stepToward(t.clientX); }
  }
  touch = null;
  if (e.touches.length === 0) { dragging = false; setTimeout(calibrate, 600); }
}, {passive: true, capture: true});
function create(){
  pano = new naver.maps.Panorama('pano', {
    position: new naver.maps.LatLng(${lat}, ${lon}),
    pov: {pan: 0, tilt: 0, fov: ${PANORAMA_DEFAULT_FOV}}
  });
  window.__setPos = function(la, lo){ pano.setPosition(new naver.maps.LatLng(la, lo)); };
  window.__setPan = function(pan){ var p = pano.getPov(); pano.setPov({pan: pan, tilt: p.tilt, fov: p.fov}); };
  naver.maps.Event.addListener(pano, 'pano_status', function(s){ post({type:'status', status:String(s)}); });
  // 매 화면 프레임 현재 방위(liveAzimuth)를 읽어 라벨을 놓는다. 앱에는 방위·시야각을 100ms 에 한 번만
  // (0.1° 이상 바뀔 때) 보낸다 — 앱은 그 값으로 상단 방위 표시·미니맵 방향·시야 밖 목적지 안내만 갱신한다.
  var lastAz = null, lastFov = null, lastSent = 0;
  naver.maps.Event.addListener(pano, 'pov_changed', function(){ calibrate(); });
  naver.maps.Event.addListener(pano, 'pano_changed', function(){ faceOffset = null; setTimeout(calibrate, 800); });
  (function frame(){
    var az = liveAzimuth(), fov = pano.getPov().fov;
    if (lastAz === null || Math.abs(wrap180(az - lastAz)) >= 0.05 || fov !== lastFov) {
      placeLabels(az);
      var now = Date.now();
      if (now - lastSent >= 100) {
        lastSent = now; lastAz = az; lastFov = fov;
        post({type:'pov', pan: az - ${PAN_TO_AZIMUTH_OFFSET}, tilt: pano.getPov().tilt, fov: fov});
      }
    }
    requestAnimationFrame(frame);
  })();
  setTimeout(calibrate, 800);
  // 거리뷰에서 화살표로 이동하면 파노라마 위치가 바뀐다. 거리 계산이 그 위치를 따라가도록 RN 에 알린다.
  // 이벤트 이름이 버전마다 다를 수 있어 여러 이벤트에서 위치를 읽고, 1m 이상 움직였을 때만 200ms 간격으로 보낸다.
  var lastPos = null, lastPosSent = 0, posTimer = null;
  function sendPos(){
    posTimer = null; lastPosSent = Date.now();
    var ll = pano.getPosition(); if (!ll) { return; }
    var la = ll.lat(), lo = ll.lng();
    if (lastPos && Math.abs(la - lastPos[0]) < 0.00001 && Math.abs(lo - lastPos[1]) < 0.00001) { return; }
    lastPos = [la, lo];
    post({type:'position', lat:la, lon:lo});
  }
  function schedulePos(){
    if (posTimer !== null) { return; }
    var wait = 200 - (Date.now() - lastPosSent);
    posTimer = setTimeout(sendPos, wait > 0 ? wait : 0);
  }
  ['pano_changed', 'position_changed', 'pov_changed'].forEach(function(ev){ naver.maps.Event.addListener(pano, ev, schedulePos); });
  post({type:'ready'});
}
// panorama 서브모듈은 maps.js 가 로드된 뒤 **비동기로** 붙는다(실기기 확인: onload 직후에는
// naver.maps.Panorama 가 undefined). 나타날 때까지 짧게 기다렸다가 생성한다.
function init(){
  var tries = 0;
  var timer = setInterval(function(){
    if (window.naver && naver.maps && naver.maps.Panorama) {
      clearInterval(timer);
      try { create(); } catch (e) { post({type:'error', detail:'create: ' + String(e)}); }
    } else if (++tries > 100) {
      clearInterval(timer);
      var has = (window.naver && naver.maps) ? Object.keys(naver.maps).length : -1;
      post({type:'error', detail:'Panorama submodule not available (naver.maps keys=' + has + ')'});
    }
  }, 100);
}
</script>
<script src="https://oapi.map.naver.com/openapi/v3/maps.js?${NAVER_SCRIPT_KEY_PARAM}=${encodeURIComponent(clientId)}&submodules=panorama"
  onload="try{init()}catch(e){post({type:'error',detail:'init: '+String(e)})}" onerror="post({type:'error',detail:'script load failed'})"></script>
</body></html>`;
}

/** URL 에서 origin(스킴+호스트[:포트])만 뽑는다. 해석할 수 없으면 null */
export function originOf(url: string | undefined | null): string | null {
  const m = url ? /^(https?:\/\/[^/\s?#]+)/.exec(url) : null;
  return m ? m[1] : null;
}

/**
 * 파노라마 WebView 가 로드해도 되는 origin 목록.
 * react-native-webview 는 화이트리스트에 없는 주소로 이동하려 하면 **시스템 브라우저(Safari)로 열어 버린다**.
 * `source.baseUrl`(예: http://localhost)이 목록에 없으면 앱이 localhost 웹사이트를 띄우는 증상이 생기므로
 * baseUrl 의 origin 을 반드시 포함한다.
 */
export function buildOriginWhitelist(baseUrl: string | undefined | null): string[] {
  const list = ['https://*'];
  const origin = originOf(baseUrl);
  if (origin && !origin.startsWith('https://')) {
    list.push(`${origin}*`);
  }
  return list;
}

/** 파노라마 안에서의 이동 허용 여부: about:blank·data·baseUrl origin·https 만. 그 외는 막는다(외부로 열지 않음). */
export function shouldAllowNavigation(url: string, baseUrl: string | undefined | null): boolean {
  if (url === 'about:blank' || url.startsWith('data:')) {
    return true;
  }
  if (url.startsWith('https://')) {
    return true;
  }
  const origin = originOf(baseUrl);
  return !!origin && url.startsWith(origin);
}
