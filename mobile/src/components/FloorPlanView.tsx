import React from 'react';
import {useWindowDimensions} from 'react-native';
import Svg, {G, Rect, Text as SvgText} from 'react-native-svg';
import {isUncertain, roomColor} from '../lib/floorPlan';
import type {PlanLayout, PlanRoom} from '../types/building';

/** 긴 이름은 첫 공백에서 두 줄로 나눈다("408호 컴퓨터과학과" → "408호" / "컴퓨터과학과"). */
export function splitLabel(label: string): string[] {
  const i = label.indexOf(' ');
  return label.length > 6 && i > 0 ? [label.slice(0, i), label.slice(i + 1)] : [label];
}

/** 방 폭에 맞춰 글자 크기를 줄인다(한글 한 글자 ≈ 글자 크기만큼 폭). */
export function fontFor(width: number, line: string): number {
  const fit = (width - 2) / Math.max(line.length, 1);
  return Math.max(1.8, Math.min(3.2, fit));
}

interface Props {
  layout: PlanLayout;
  selectedId?: string | null;
  onSelect?: (room: PlanRoom) => void;
}

/**
 * 층별 도식 렌더러(react-native-svg). 방은 종류별 색, 신뢰도가 낮은 방은 점선,
 * 선택·강조된 방은 굵은 파란 테두리. 도식의 좌표는 임의 값이므로 비율만 유지해 화면 폭에 맞춘다.
 */
export function FloorPlanView({layout, selectedId, onSelect}: Props) {
  const {width} = useWindowDimensions();
  const pad = 16;
  const svgW = width - pad * 2;
  const svgH = (svgW * layout.size.h) / layout.size.w;

  return (
    <Svg
      width={svgW}
      height={svgH}
      viewBox={`0 0 ${layout.size.w} ${layout.size.h}`}
      accessibilityLabel="층별 도식">
      <Rect x={0} y={0} width={layout.size.w} height={layout.size.h} fill="#fafafa" stroke="#999" strokeWidth={0.4} />
      {layout.corridor ? (
        <Rect
          x={layout.corridor.x}
          y={layout.corridor.y}
          width={layout.corridor.w}
          height={layout.corridor.h}
          fill="#f1f1f1"
        />
      ) : null}
      {layout.corridor ? (
        <SvgText
          x={layout.corridor.x + layout.corridor.w / 2}
          y={layout.corridor.y + layout.corridor.h / 2 + 1.2}
          fontSize={3}
          fill="#aaa"
          textAnchor="middle">
          복도
        </SvgText>
      ) : null}
      {layout.rooms.map(r => {
        const selected = selectedId === r.id;
        return (
          <G key={r.id} onPress={() => onSelect?.(r)}>
            <Rect
              x={r.x}
              y={r.y}
              width={r.w}
              height={r.h}
              fill={roomColor(r.type)}
              stroke={selected ? '#0066cc' : '#777'}
              strokeWidth={selected ? 1.4 : 0.5}
              strokeDasharray={isUncertain(r) && !selected ? '1.6 1.2' : undefined}
              rx={0.8}
            />
            {splitLabel(r.label).map((line, i, lines) => (
              <SvgText
                key={i}
                x={r.x + r.w / 2}
                y={r.y + r.h / 2 + 1 + (i - (lines.length - 1) / 2) * 3.6}
                fontSize={fontFor(r.w, line)}
                fill="#222"
                textAnchor="middle"
                fontWeight={selected ? 'bold' : 'normal'}>
                {line}
              </SvgText>
            ))}
          </G>
        );
      })}
    </Svg>
  );
}
