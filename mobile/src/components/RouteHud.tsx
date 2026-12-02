import React, {useMemo} from 'react';
import {ActivityIndicator, View} from 'react-native';
import Svg, {Circle, Path} from 'react-native-svg';
import {routeErrorMessage} from '../api/routes';
import {makeProjector, polylinesToPath} from '../lib/campusSchematic';
import {formatDistance} from '../lib/nearbyList';
import {formatWalkTime} from '../lib/route';
import {INSTRUCTION_TEXT, type GuideState, type Pt} from '../lib/routeGuide';
import {colors, radius} from '../theme/tokens';
import type {WalkingRoute} from '../types/route';
import {AppText} from '../ui/AppText';
import {Glass} from '../ui/Glass';
import {PillButton} from '../ui/PillButton';
import {ArrowUpIcon} from './icons';

interface Props {
  destinationName: string;
  route: WalkingRoute | null;
  state: GuideState | null;
  here: Pt | null;
  error: unknown;
  top: number;
  bottom: number;
  onRetry: () => void;
  onEnd: () => void;
}

const WALK_SPEED_MPS = 1.2;

/**
 * AR 길안내 HUD(시안 "AR 길안내"): 위 안내 카드(방향·남은 거리), 바닥 방향 화살표, 아래 경로 미리보기·안내 종료.
 * 카메라·거리뷰 위의 오버레이일 뿐 카메라 세션을 소유하지 않는다(CAMERA-AR-LIFECYCLE).
 */
export function RouteHud({destinationName, route, state, here, error, top, bottom, onRetry, onEnd}: Props) {
  const arrived = state?.instruction === 'arrived';
  const angle = state?.relativeAngle ?? 0;
  return (
    <>
      <Glass radius={radius.sheet} style={{position: 'absolute', top, left: 12, right: 12, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16}}>
        <View style={{width: 64, height: 64, borderRadius: radius.card, backgroundColor: arrived ? '#15803D' : colors.primary, alignItems: 'center', justifyContent: 'center'}}>
          {state ? (
            <View style={{transform: [{rotate: `${arrived ? 0 : angle}deg`}]}}>
              <ArrowUpIcon size={34} color="#fff" />
            </View>
          ) : (
            <ActivityIndicator color="#fff" />
          )}
        </View>
        <View style={{flex: 1, gap: 2}}>
          {state ? (
            <>
              <AppText weight="extrabold" size={30} lh={38}>
                {arrived ? `${destinationName} 도착` : INSTRUCTION_TEXT[state.instruction]}
              </AppText>
              <AppText weight="semibold" size={15} color={colors.textMuted}>
                {arrived
                  ? '안내를 종료해도 됩니다'
                  : `${destinationName}까지 ${formatDistance(state.remainingMeters)} · ${formatWalkTime(state.remainingMeters / WALK_SPEED_MPS)}`}
              </AppText>
            </>
          ) : error ? (
            <>
              <AppText size={14} color={colors.danger}>
                {routeErrorMessage(error)}
              </AppText>
              <PillButton label="다시 시도" variant="soft" onPress={onRetry} style={{alignSelf: 'flex-start', marginTop: 6}} />
            </>
          ) : (
            <AppText weight="semibold" size={15} color={colors.textMuted}>
              {destinationName}까지 경로를 찾는 중…
            </AppText>
          )}
        </View>
      </Glass>

      {state && !arrived ? <GroundArrows angle={angle} bottom={bottom + 96} /> : null}

      <Glass radius={radius.sheet} style={{position: 'absolute', left: 12, right: 12, bottom, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12}}>
        <RoutePreview route={route} here={here} />
        <PillButton label="안내 종료" variant="dark" height={56} size={17} onPress={onEnd} style={{flex: 1}} />
      </Glass>
    </>
  );
}

/**
 * 바닥에 놓인 듯한 반투명 방향 화살표 3개. 바닥 평면 위의 꺾쇠를 진행 방향으로 돌린 뒤 원근 투영해 2D SVG 로 그린다
 * (3D transform 을 쓰면 iOS 에서 위 안내 카드가 가려졌다).
 */
function GroundArrows({angle, bottom}: {angle: number; bottom: number}) {
  const W = 380;
  const H = 220;
  const paths = useMemo(() => groundChevrons(Math.max(-75, Math.min(75, angle)), W, H), [angle]);
  return (
    <View pointerEvents="none" style={{position: 'absolute', left: 0, right: 0, bottom, alignItems: 'center'}} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={W} height={H}>
        {paths.map((d, i) => (
          <Path key={i} d={d} fill={colors.accent} fillOpacity={0.62 - i * 0.14} stroke="#fff" strokeOpacity={0.8} strokeWidth={2.5} strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
}

/**
 * 바닥(카메라 높이 1.6m) 위 꺾쇠 3개(앞 2·3.6·5.2m)를 angle 만큼 돌려 투영한 SVG path. 가까운 것부터.
 * 화면 좌표: 가로 중앙이 정면, 아래쪽이 가까운 곳.
 */
export function groundChevrons(angleDeg: number, W: number, H: number): string[] {
  // 초점 거리·수평선은 가장 가까운 꺾쇠가 그림 아래 끝, 가장 먼 꺾쇠가 위쪽에 들어오도록 정했다(H 220 기준)
  const f = (285 * H) / 220;
  const cam = 1.6;
  const horizon = -0.23 * H; // 수평선은 그림 위쪽 바깥
  const a = (angleDeg * Math.PI) / 180;
  // 꺾쇠 모양(바닥 좌표, x 오른쪽·z 앞, m): 끝이 앞쪽을 향한다
  const shape = [
    [-0.55, 0],
    [0, 0.45],
    [0.55, 0],
    [0.55, -0.25],
    [0, 0.2],
    [-0.55, -0.25],
  ];
  return [2, 3.6, 5.2].map(dist => {
    const pts = shape.map(([x, z]) => {
      const zz = z + dist;
      // 진행 방향으로 회전(카메라 기준)
      const rx = x * Math.cos(a) + zz * Math.sin(a);
      const rz = -x * Math.sin(a) + zz * Math.cos(a);
      const depth = Math.max(0.5, rz);
      return [W / 2 + (f * rx) / depth, horizon + (f * cam) / depth];
    });
    return `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
  });
}

/** 경로 미리보기(작은 그림). 네이티브 지도를 하나 더 띄우지 않으려고 경로 선만 그린다. */
function RoutePreview({route, here}: {route: WalkingRoute | null; here: Pt | null}) {
  const W = 112;
  const H = 72;
  const drawn = useMemo(() => {
    if (!route || route.points.length < 2) {
      return null;
    }
    const proj = makeProjector(route.points, W, 10, H);
    if (!proj) {
      return null;
    }
    // 세로가 짧으면 가운데 정렬
    const dy = (H - proj.height) / 2;
    const project = (la: number, lo: number) => {
      const p = proj.project(la, lo);
      return {x: p.x, y: p.y + dy};
    };
    const end = project(route.points[route.points.length - 1].latitude, route.points[route.points.length - 1].longitude);
    return {d: polylinesToPath([route.points.map(p => [p.latitude, p.longitude])], project), end, project};
  }, [route]);
  const me = drawn && here ? drawn.project(here.latitude, here.longitude) : null;
  return (
    <View style={{width: W, height: H, borderRadius: radius.card, overflow: 'hidden', backgroundColor: '#F2F5F9', borderWidth: 1, borderColor: colors.line}}>
      {drawn ? (
        <Svg width={W} height={H} accessibilityLabel="경로 미리보기">
          <Path d={drawn.d} stroke="#fff" strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Path d={drawn.d} stroke={colors.primary} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={drawn.end.x} cy={drawn.end.y} r={5} fill={colors.primary} stroke="#fff" strokeWidth={2} />
          {me ? <Circle cx={me.x} cy={me.y} r={5} fill={colors.accent} stroke="#fff" strokeWidth={2} /> : null}
        </Svg>
      ) : null}
    </View>
  );
}
