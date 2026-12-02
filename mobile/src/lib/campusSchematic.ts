/**
 * 캠퍼스 도식 지도(자체 벡터) 좌표 변환.
 * 건물 좌표(WGS84)를 등장방형(equirectangular) 근사로 미터 단위로 펴서 SVG 뷰박스에 맞춘다.
 * 캠퍼스 규모(약 1km)에서는 오차가 무시할 만하다. 북쪽이 위. 지도 제공자의 타일·그림을 쓰지 않는다.
 */
export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface SchematicBuilding extends GeoPoint {
  id: number;
  name: string;
  college: string | null;
}

export interface Placed<T> {
  item: T;
  x: number;
  y: number;
}

export interface SchematicLayout<T> {
  width: number;
  height: number;
  placed: Placed<T>[];
}

const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LON_AT_EQUATOR = 111320;

/** 단과대별 마커 색. 목록에 없으면 회색 계열. */
const COLLEGE_COLORS: Record<string, string> = {
  본부: '#2b6cb0',
  농생명대학: '#2f9e44',
  공과대학: '#e8590c',
  자연과학대학: '#7048e8',
  사범대학: '#0c8599',
  인문대학: '#c2255c',
  법과대학: '#6d4c41',
  약학대학: '#ae3ec9',
  사회과학대학: '#1098ad',
  경영대학: '#f08c00',
  기숙사: '#868e96',
};
const FALLBACK_COLOR = '#495057';

export function collegeColor(college: string | null | undefined): string {
  return (college && COLLEGE_COLORS[college]) || FALLBACK_COLOR;
}

export interface Projector {
  width: number;
  height: number;
  project: (lat: number, lon: number) => {x: number; y: number};
}

/**
 * 좌표 집합을 width×(비율에 맞춘 height) 뷰박스에 맞추는 투영기를 만든다. padding 은 뷰박스 단위.
 * 건물 핀과 지도 배경(도로·건물 외곽)이 같은 투영기를 써야 위치가 맞는다.
 */
export function makeProjector(
  points: GeoPoint[],
  width: number,
  padding = 40,
  maxHeight = width * 1.4,
): Projector | null {
  const valid = points.filter(i => Number.isFinite(i.latitude) && Number.isFinite(i.longitude));
  if (valid.length === 0) {
    return null;
  }
  const lat0 = valid.reduce((s, i) => s + i.latitude, 0) / valid.length;
  const kx = M_PER_DEG_LON_AT_EQUATOR * Math.cos((lat0 * Math.PI) / 180);
  const mx = (lon: number) => lon * kx;
  const my = (lat: number) => -lat * M_PER_DEG_LAT;
  const xs = valid.map(i => mx(i.longitude));
  const ys = valid.map(i => my(i.latitude));
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(Math.max(...xs) - minX, 1);
  const spanY = Math.max(Math.max(...ys) - minY, 1);
  const scale = Math.min((width - padding * 2) / spanX, (maxHeight - padding * 2) / spanY);
  const height = Math.round(spanY * scale + padding * 2);
  const offX = (width - spanX * scale) / 2;
  return {
    width,
    height,
    project: (lat, lon) => ({x: offX + (mx(lon) - minX) * scale, y: padding + (my(lat) - minY) * scale}),
  };
}

/**
 * 건물들을 width×(비율에 맞춘 height) 뷰박스 안에 배치한다. padding 은 뷰박스 단위.
 * 좌표가 하나도 없으면 빈 배치를 돌려준다. 점이 하나뿐이면 가운데에 둔다.
 */
export function layoutBuildings<T extends GeoPoint>(
  items: T[],
  width: number,
  padding = 40,
  maxHeight = width * 1.4,
): SchematicLayout<T> {
  const proj = makeProjector(items, width, padding, maxHeight);
  if (!proj) {
    return {width, height: Math.round(width * 0.75), placed: []};
  }
  return {
    width,
    height: proj.height,
    placed: items
      .filter(i => Number.isFinite(i.latitude) && Number.isFinite(i.longitude))
      .map(i => ({item: i, ...proj.project(i.latitude, i.longitude)})),
  };
}

/** [[lat, lon], ...] 선·고리를 SVG path d 문자열로(여러 개를 하나의 path 로 합쳐 요소 수를 줄인다) */
export function polylinesToPath(
  lines: [number, number][][],
  project: Projector['project'],
  close = false,
): string {
  const parts: string[] = [];
  for (const line of lines) {
    let d = '';
    line.forEach(([la, lo], i) => {
      const p = project(la, lo);
      d += `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    });
    parts.push(close ? `${d}Z` : d);
  }
  return parts.join('');
}

/** 점이 다각형 안에 있는가(ray casting, 좌표는 [lat, lon]) */
export function pointInPolygon(lat: number, lon: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i];
    const [yj, xj] = poly[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function centroid(poly: [number, number][]): GeoPoint {
  const n = poly.length - 1 || 1;
  let la = 0;
  let lo = 0;
  for (let i = 0; i < poly.length - 1; i++) {
    la += poly[i][0];
    lo += poly[i][1];
  }
  return {latitude: la / n, longitude: lo / n};
}

/**
 * 우리 DB 건물(점)과 OSM 건물 외곽을 짝짓는다: 점을 포함하는 외곽 → 없으면 중심이 maxMeters 이내로 가장 가까운 외곽.
 * 건물 id → OSM 외곽 인덱스. 짝이 없으면 키가 없다. 한 외곽을 여러 건물이 차지하지 않게 먼저 포함 관계를 우선한다.
 */
export function matchFootprints(
  buildings: {id: number; latitude: number; longitude: number}[],
  footprints: [number, number][][],
  maxMeters = 35,
): Map<number, number> {
  const out = new Map<number, number>();
  const used = new Set<number>();
  const cents = footprints.map(centroid);
  const rest: typeof buildings = [];
  for (const b of buildings) {
    const idx = footprints.findIndex((f, i) => !used.has(i) && pointInPolygon(b.latitude, b.longitude, f));
    if (idx >= 0) {
      out.set(b.id, idx);
      used.add(idx);
    } else {
      rest.push(b);
    }
  }
  for (const b of rest) {
    const kx = M_PER_DEG_LON_AT_EQUATOR * Math.cos((b.latitude * Math.PI) / 180);
    let best = -1;
    let bestD = maxMeters;
    cents.forEach((c, i) => {
      if (used.has(i)) {
        return;
      }
      const d = Math.hypot((c.longitude - b.longitude) * kx, (c.latitude - b.latitude) * M_PER_DEG_LAT);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best >= 0) {
      out.set(b.id, best);
      used.add(best);
    }
  }
  return out;
}
