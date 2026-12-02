/**
 * 캠퍼스 보행로 그래프와 최단 경로(순수 함수 — Nest·DB 에 의존하지 않는다).
 * 규모(노드 약 2,700개)가 작아 메모리에서 Dijkstra 로 계산한다.
 */
export interface LatLon {
  latitude: number;
  longitude: number;
}

export interface WalkData {
  attribution: string;
  /** pts 는 [위도, 경도] 목록 */
  lines: { steps: boolean; pts: number[][] }[];
}

export interface WalkEdge {
  a: number;
  b: number;
  length: number;
  steps: boolean;
}

export interface WalkGraph {
  nodes: LatLon[];
  edges: WalkEdge[];
  /** 노드 → 연결된 간선 번호 */
  adjacency: number[][];
}

export interface Snap {
  edge: number;
  /** 간선 a→b 위의 위치 0~1 */
  t: number;
  point: LatLon;
  /** 원래 좌표에서 길까지의 거리(m) */
  distance: number;
}

export interface WalkRoute {
  /** 출발 좌표 → 보행로 → 목적지 좌표 */
  points: LatLon[];
  /** 접근 구간을 포함한 전체 거리(m) */
  distanceMeters: number;
  /** 출발 좌표에서 보행로까지(m) */
  startAccessMeters: number;
  /** 보행로에서 목적지 좌표까지(m) */
  endAccessMeters: number;
  includesSteps: boolean;
}

const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LON_AT_EQUATOR = 111320;
/** 이보다 짧게 걸친 계단 구간은 "계단 있음"으로 치지 않는다 */
const MIN_STEPS_METERS = 0.5;

/** 두 좌표 사이 거리(m). 캠퍼스 규모에서는 평면 근사로 충분하다. */
export function metersBetween(p: LatLon, q: LatLon): number {
  const kx = M_PER_DEG_LON_AT_EQUATOR * Math.cos((((p.latitude + q.latitude) / 2) * Math.PI) / 180);
  return Math.hypot((q.longitude - p.longitude) * kx, (q.latitude - p.latitude) * M_PER_DEG_LAT);
}

/**
 * 좌표를 공유하는 선들을 이어 그래프를 만든다. 가장 큰 연결 성분만 남긴다 —
 * 끊어진 조각에 출발·목적지가 붙으면 경로를 찾지 못하기 때문이다.
 */
export function buildWalkGraph(data: WalkData): WalkGraph {
  const ids = new Map<string, number>();
  const nodes: LatLon[] = [];
  const edges: WalkEdge[] = [];
  const nodeId = ([latitude, longitude]: number[]): number => {
    const key = `${latitude},${longitude}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = nodes.push({ latitude, longitude }) - 1;
      ids.set(key, id);
    }
    return id;
  };
  for (const line of data.lines) {
    for (let i = 1; i < line.pts.length; i++) {
      const a = nodeId(line.pts[i - 1]);
      const b = nodeId(line.pts[i]);
      if (a !== b) {
        edges.push({ a, b, length: metersBetween(nodes[a], nodes[b]), steps: line.steps });
      }
    }
  }

  const parent = nodes.map((_, i) => i);
  const root = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  for (const e of edges) {
    parent[root(e.a)] = root(e.b);
  }
  const size = new Map<number, number>();
  nodes.forEach((_, i) => size.set(root(i), (size.get(root(i)) ?? 0) + 1));
  const main = [...size.entries()].sort((x, y) => y[1] - x[1])[0]?.[0];

  const kept = edges.filter((e) => root(e.a) === main);
  const adjacency: number[][] = nodes.map(() => []);
  kept.forEach((e, i) => {
    adjacency[e.a].push(i);
    adjacency[e.b].push(i);
  });
  return { nodes, edges: kept, adjacency };
}

/** 좌표에서 가장 가까운 보행로 위의 점(선분 투영) */
export function snapToGraph(graph: WalkGraph, p: LatLon): Snap | null {
  const kx = M_PER_DEG_LON_AT_EQUATOR * Math.cos((p.latitude * Math.PI) / 180);
  let best: Snap | null = null;
  graph.edges.forEach((e, edge) => {
    const a = graph.nodes[e.a];
    const b = graph.nodes[e.b];
    const ax = (a.longitude - p.longitude) * kx;
    const ay = (a.latitude - p.latitude) * M_PER_DEG_LAT;
    const dx = (b.longitude - a.longitude) * kx;
    const dy = (b.latitude - a.latitude) * M_PER_DEG_LAT;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len2));
    const distance = Math.hypot(ax + t * dx, ay + t * dy);
    if (best === null || distance < best.distance) {
      best = {
        edge,
        t,
        distance,
        point: {
          latitude: a.latitude + t * (b.latitude - a.latitude),
          longitude: a.longitude + t * (b.longitude - a.longitude),
        },
      };
    }
  });
  return best;
}

/** 거리 최소 힙 */
class MinHeap {
  private readonly items: [number, number][] = [];

  get size(): number {
    return this.items.length;
  }

  push(distance: number, node: number): void {
    const h = this.items;
    let i = h.push([distance, node]) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (h[up][0] <= h[i][0]) break;
      [h[up], h[i]] = [h[i], h[up]];
      i = up;
    }
  }

  pop(): [number, number] {
    const h = this.items;
    const top = h[0];
    const last = h.pop()!;
    if (h.length > 0) {
      h[0] = last;
      let i = 0;
      for (;;) {
        let m = i;
        for (const c of [2 * i + 1, 2 * i + 2]) {
          if (c < h.length && h[c][0] < h[m][0]) m = c;
        }
        if (m === i) break;
        [h[m], h[i]] = [h[i], h[m]];
        i = m;
      }
    }
    return top;
  }
}

/** 두 좌표 사이 최단 보행 경로. 그래프가 비었거나 이어지지 않으면 null. */
export function findRoute(graph: WalkGraph, from: LatLon, to: LatLon): WalkRoute | null {
  const start = snapToGraph(graph, from);
  const end = snapToGraph(graph, to);
  if (!start || !end) {
    return null;
  }
  const startEdge = graph.edges[start.edge];
  const endEdge = graph.edges[end.edge];

  const dist = new Array<number>(graph.nodes.length).fill(Infinity);
  const prev = new Array<{ node: number; edge: number } | null>(graph.nodes.length).fill(null);
  const heap = new MinHeap();
  for (const [node, d] of [
    [startEdge.a, start.t * startEdge.length],
    [startEdge.b, (1 - start.t) * startEdge.length],
  ]) {
    if (d < dist[node]) {
      dist[node] = d;
      heap.push(d, node);
    }
  }

  // 같은 간선 위라면 간선을 따라 바로 가는 것이 첫 후보다
  let best = start.edge === end.edge ? Math.abs(start.t - end.t) * startEdge.length : Infinity;
  let bestNode: number | null = null;
  const tail = new Map<number, number>([[endEdge.a, end.t * endEdge.length]]);
  tail.set(endEdge.b, Math.min(tail.get(endEdge.b) ?? Infinity, (1 - end.t) * endEdge.length));

  while (heap.size > 0) {
    const [d, u] = heap.pop();
    if (d >= best) break;
    if (d > dist[u]) continue;
    const rest = tail.get(u);
    if (rest !== undefined && d + rest < best) {
      best = d + rest;
      bestNode = u;
    }
    for (const ei of graph.adjacency[u]) {
      const e = graph.edges[ei];
      const v = e.a === u ? e.b : e.a;
      const nd = d + e.length;
      if (nd < dist[v]) {
        dist[v] = nd;
        prev[v] = { node: u, edge: ei };
        heap.push(nd, v);
      }
    }
  }
  if (!Number.isFinite(best)) {
    return null;
  }

  const middle: LatLon[] = [];
  let includesSteps = false;
  const uses = (edge: WalkEdge, meters: number) => {
    if (edge.steps && meters > MIN_STEPS_METERS) includesSteps = true;
  };
  if (bestNode === null) {
    uses(startEdge, best);
  } else {
    let node: number = bestNode;
    uses(endEdge, tail.get(node)!);
    middle.unshift(graph.nodes[node]);
    for (let step = prev[node]; step; step = prev[node]) {
      uses(graph.edges[step.edge], graph.edges[step.edge].length);
      node = step.node;
      middle.unshift(graph.nodes[node]);
    }
    uses(startEdge, dist[node]);
  }

  const points: LatLon[] = [];
  for (const p of [from, start.point, ...middle, end.point, to]) {
    const last = points[points.length - 1];
    if (!last || metersBetween(last, p) > 0.5) {
      points.push({ latitude: p.latitude, longitude: p.longitude });
    }
  }
  return {
    points,
    distanceMeters: start.distance + best + end.distance,
    startAccessMeters: start.distance,
    endAccessMeters: end.distance,
    includesSteps,
  };
}
