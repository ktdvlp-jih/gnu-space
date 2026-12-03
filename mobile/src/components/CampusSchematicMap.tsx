import React, {useEffect, useMemo, useRef, useState} from 'react';
import {PanResponder, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import Svg, {Circle, G, Path, Text as SvgText} from 'react-native-svg';
import campusOsm from '../assets/campus-osm.json';
import {
  collegeColor,
  makeProjector,
  matchFootprints,
  polylinesToPath,
} from '../lib/campusSchematic';
import type {BuildingSummary} from '../types/building';
import type {WalkingRoute} from '../types/route';

type Line = [number, number][];
interface CampusOsm {
  attribution: string;
  buildings: {pts: Line; name: string | null}[];
  roads: {major: Line[]; minor: Line[]; foot: Line[]; steps: Line[]};
  water: Line[];
  pitches: {pts: Line; kind: string}[];
}
const OSM = campusOsm as unknown as CampusOsm;

interface Props {
  buildings: BuildingSummary[];
  selectedId: number | null;
  onSelect: (building: BuildingSummary) => void;
  /** 길찾기 경로. 있으면 범례를 숨겨 안내 배너와 겹치지 않게 한다 */
  route?: WalkingRoute | null;
  /** 현재 위치(모르면 null) — 파란 점으로 그린다 */
  here?: {latitude: number; longitude: number} | null;
  /** 바라보는 방향(0~360, 북쪽 기준). 도식은 북쪽이 위라 그대로 회전한다 */
  heading?: number | null;
  /** 값이 바뀔 때마다 현재 위치로 화면을 옮기고 확대한다(내 위치 버튼) */
  focusNonce?: number;
  /** 현재 위치가 도식 범위 밖일 때 */
  onOutOfRange?: () => void;
  /** 떠 있는 위·아래 패널이 가리는 높이 — 범례·확대 버튼·출처를 그 안쪽에 둔다 */
  insetTop?: number;
  insetBottom?: number;
}

const VIEW_W = 1000;
const MAX_ZOOM = 4;

/**
 * 캠퍼스 도식 지도 — OpenStreetMap 의 도로·보행로·건물 외곽·운동장·하천을 우리가 직접 그린 자체 벡터 지도.
 * 건물 핀은 DB 좌표이고, 핀이 속한 OSM 건물 외곽은 단과대 색으로 칠한다. 이미지 타일이나 학교 책자 그림은 쓰지 않는다.
 * 데이터 © OpenStreetMap contributors (ODbL) — 화면에 출처를 표기한다.
 */
export function CampusSchematicMap({buildings, selectedId, onSelect, route, here = null, heading = null, focusNonce, onOutOfRange, insetTop = 8, insetBottom = 8}: Props) {
  const proj = useMemo(() => makeProjector(buildings, VIEW_W, 90), [buildings]);

  // 배경 path 들은 투영이 바뀔 때만 다시 만든다(종류별로 하나의 path 로 합쳐 SVG 요소 수를 줄인다)
  const scene = useMemo(() => {
    if (!proj) {
      return null;
    }
    const inView = (line: Line) =>
      line.some(([la, lo]) => {
        const p = proj.project(la, lo);
        return p.x > -120 && p.x < proj.width + 120 && p.y > -120 && p.y < proj.height + 120;
      });
    const keep = (lines: Line[]) => lines.filter(inView);
    const footprints = OSM.buildings.map(b => b.pts);
    const matched = matchFootprints(buildings, footprints);
    const tinted = new Map<string, string[]>(); // 색 → path d 목록
    buildings.forEach(b => {
      const i = matched.get(b.id);
      if (i !== undefined) {
        const c = collegeColor(b.college);
        tinted.set(c, [...(tinted.get(c) ?? []), polylinesToPath([footprints[i]], proj.project, true)]);
      }
    });
    const matchedIdx = new Set(matched.values());
    return {
      buildingsPath: polylinesToPath(
        keep(footprints.filter((_, i) => !matchedIdx.has(i))),
        proj.project,
        true,
      ),
      tinted: [...tinted.entries()].map(([color, ds]) => ({color, d: ds.join('')})),
      major: polylinesToPath(keep(OSM.roads.major), proj.project),
      minor: polylinesToPath(keep(OSM.roads.minor), proj.project),
      foot: polylinesToPath(keep(OSM.roads.foot), proj.project),
      steps: polylinesToPath(keep(OSM.roads.steps), proj.project),
      water: polylinesToPath(keep(OSM.water), proj.project),
      pitches: polylinesToPath(keep(OSM.pitches.map(p => p.pts)), proj.project, true),
      pins: buildings.map(b => ({b, ...proj.project(b.latitude, b.longitude)})),
    };
  }, [proj, buildings]);

  const routePath = useMemo(
    () =>
      proj && route
        ? polylinesToPath([route.points.map(p => [p.latitude, p.longitude])], proj.project)
        : '',
    [proj, route],
  );

  const legend = useMemo(() => {
    const seen = new Map<string, string>();
    buildings.forEach(b => {
      const k = b.college ?? '기타';
      if (!seen.has(k)) {
        seen.set(k, collegeColor(b.college));
      }
    });
    return [...seen.entries()];
  }, [buildings]);

  // 확대·이동: 중심(cx, cy)과 배율. 드래그로 이동하고 +/- 로 확대한다.
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState<{x: number; y: number} | null>(null);
  const boxW = useRef(0);
  const zoomRef = useRef(1);
  zoomRef.current = zoom;
  const lastDx = useRef(0);
  const lastDy = useRef(0);
  const W = proj?.width ?? VIEW_W;
  const H = proj?.height ?? VIEW_W * 0.75;
  const c = center ?? {x: W / 2, y: H / 2};
  const clampCenter = (x: number, y: number, z: number) => ({
    x: Math.min(W - W / (2 * z), Math.max(W / (2 * z), x)),
    y: Math.min(H - H / (2 * z), Math.max(H / (2 * z), y)),
  });

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => zoomRef.current > 1 && Math.hypot(g.dx, g.dy) > 6,
        onPanResponderGrant: () => {
          lastDx.current = 0;
          lastDy.current = 0;
        },
        onPanResponderMove: (_e, g) => {
          const k = (boxW.current || 1) / W; // 뷰박스 → 화면 px
          const dx = (g.dx - lastDx.current) / (k * zoomRef.current);
          const dy = (g.dy - lastDy.current) / (k * zoomRef.current);
          lastDx.current = g.dx;
          lastDy.current = g.dy;
          setCenter(prev => {
            const base = prev ?? {x: W / 2, y: H / 2};
            return clampCenter(base.x - dx, base.y - dy, zoomRef.current);
          });
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [W, H],
  );

  const changeZoom = (next: number) => {
    const z = Math.min(MAX_ZOOM, Math.max(1, next));
    setZoom(z);
    setCenter(prev => clampCenter((prev ?? {x: W / 2, y: H / 2}).x, (prev ?? {x: W / 2, y: H / 2}).y, z));
  };

  // 현재 위치(뷰박스 좌표). 도식 범위(가장자리 여백 포함) 밖이면 그리지 않는다.
  const herePt = useMemo(() => {
    if (!proj || !here) {
      return null;
    }
    const p = proj.project(here.latitude, here.longitude);
    return p.x >= 0 && p.x <= proj.width && p.y >= 0 && p.y <= proj.height ? p : null;
  }, [proj, here]);

  // 내 위치 버튼: 현재 위치를 가운데로, 최소 2.5배 확대
  useEffect(() => {
    if (focusNonce === undefined) {
      return;
    }
    if (!herePt) {
      onOutOfRange?.();
      return;
    }
    const z = Math.max(zoomRef.current, 2.5);
    setZoom(z);
    setCenter(clampCenter(herePt.x, herePt.y, z));
    // 버튼을 누를 때(nonce)만 실행한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce]);

  const vbW = W / zoom;
  const vbH = H / zoom;
  const pinR = 17 / Math.pow(zoom, 0.6);

  return (
    <View
      style={styles.wrap}
      onLayout={e => {
        boxW.current = e.nativeEvent.layout.width;
      }}
      {...pan.panHandlers}>
      <Svg width="100%" height="100%" viewBox={`${c.x - vbW / 2} ${c.y - vbH / 2} ${vbW} ${vbH}`} preserveAspectRatio="xMidYMid meet">
        <Path d={`M-2000 -2000H4000V4000H-2000Z`} fill="#eef2e6" />
        {scene ? (
          <>
            <Path d={scene.pitches} fill="#cfe6bf" stroke="#b5d3a2" strokeWidth={2} />
            <Path d={scene.water} fill="none" stroke="#a9d3ee" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            {/* 도로: 바깥 윤곽(회색)을 먼저, 위에 흰 선 */}
            <Path d={scene.minor} fill="none" stroke="#d5dae0" strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round" />
            <Path d={scene.major} fill="none" stroke="#c9cfd8" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
            <Path d={scene.minor} fill="none" stroke="#ffffff" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
            <Path d={scene.major} fill="none" stroke="#ffffff" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            <Path d={scene.foot} fill="none" stroke="#f3d9bd" strokeWidth={2.4} strokeDasharray="6 5" strokeLinecap="round" />
            <Path d={scene.steps} fill="none" stroke="#e0bf9a" strokeWidth={3} strokeDasharray="2 3" />
            <Path d={scene.buildingsPath} fill="#dde1e7" stroke="#c3c9d2" strokeWidth={1.6} />
            {scene.tinted.map(t => (
              <Path key={t.color} d={t.d} fill={t.color} fillOpacity={0.45} stroke={t.color} strokeWidth={2} />
            ))}
            {routePath ? (
              <>
                <Path d={routePath} fill="none" stroke="#ffffff" strokeWidth={13 / Math.pow(zoom, 0.6)} strokeLinecap="round" strokeLinejoin="round" />
                <Path d={routePath} fill="none" stroke="#0b57b5" strokeWidth={8 / Math.pow(zoom, 0.6)} strokeLinecap="round" strokeLinejoin="round" />
              </>
            ) : null}
            {herePt ? (
              <G x={herePt.x} y={herePt.y}>
                {heading !== null ? (
                  <G rotation={heading} scale={1.6 / Math.pow(zoom, 0.6)}>
                    <Path d="M0 0 L-18 -28 A34 34 0 0 1 18 -28 Z" fill="#2563eb" fillOpacity={0.28} />
                  </G>
                ) : null}
                <Circle r={34 / Math.pow(zoom, 0.6)} fill="#2563eb" fillOpacity={0.18} />
                <Circle r={13 / Math.pow(zoom, 0.6)} fill="#2563eb" stroke="#fff" strokeWidth={5 / Math.pow(zoom, 0.6)} />
              </G>
            ) : null}
            {scene.pins.map(({b, x, y}) => {
              const on = b.id === selectedId;
              const r = on ? pinR * 1.35 : pinR;
              return (
                <G key={b.id} x={x} y={y} onPress={() => onSelect(b)}>
                  <Circle r={r * 1.9} fill="transparent" />
                  <Circle r={r * 1.35} fill={collegeColor(b.college)} fillOpacity={on ? 0.3 : 0.18} />
                  <Circle r={r} fill={collegeColor(b.college)} stroke="#fff" strokeWidth={on ? 4.5 : 3.2} />
                  <Circle r={r * 0.32} fill="#fff" />
                  {on ? (
                    <>
                      <SvgText y={-r * 1.9} fontSize={30 / Math.pow(zoom, 0.4)} fontWeight="700" fill="#fff" stroke="#fff" strokeWidth={7} textAnchor="middle">
                        {b.name}
                      </SvgText>
                      <SvgText y={-r * 1.9} fontSize={30 / Math.pow(zoom, 0.4)} fontWeight="700" fill="#111" textAnchor="middle">
                        {b.name}
                      </SvgText>
                    </>
                  ) : null}
                </G>
              );
            })}
          </>
        ) : null}
      </Svg>
      {route ? null : (
        <View style={[styles.legend, {top: insetTop}]} pointerEvents="none">
          {legend.map(([name, color]) => (
            <View key={name} style={styles.legendRow}>
              <View style={[styles.dot, {backgroundColor: color}]} />
              <Text style={styles.legendText}>{name}</Text>
            </View>
          ))}
        </View>
      )}
      <View style={[styles.zoomBox, {bottom: insetBottom + 8}]}>
        <TouchableOpacity style={styles.zoomBtn} onPress={() => changeZoom(zoom * 1.6)} accessibilityRole="button" accessibilityLabel="확대">
          <Text style={styles.zoomText}>＋</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.zoomBtn} onPress={() => changeZoom(zoom / 1.6)} accessibilityRole="button" accessibilityLabel="축소">
          <Text style={styles.zoomText}>－</Text>
        </TouchableOpacity>
      </View>
      <Text style={[styles.note, {bottom: insetBottom + 8}]}>{OSM.attribution} · 도식 지도</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // 아래 주변 건물 패널이 지도를 16px 덮으므로 그만큼 그림 영역을 올린다
  wrap: {flex: 1, backgroundColor: '#eef2e6'},
  legend: {
    position: 'absolute',
    left: 8,
    top: 8,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  legendRow: {flexDirection: 'row', alignItems: 'center', marginVertical: 1},
  dot: {width: 9, height: 9, borderRadius: 5, marginRight: 5},
  legendText: {fontSize: 10, color: '#333'},
  note: {position: 'absolute', left: 8, fontSize: 10, color: '#6b7a5e'},
  zoomBox: {position: 'absolute', right: 12, bottom: 28, borderRadius: 10, overflow: 'hidden', backgroundColor: '#fff'},
  zoomBtn: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center'},
  zoomText: {fontSize: 20, color: '#333'},

});
