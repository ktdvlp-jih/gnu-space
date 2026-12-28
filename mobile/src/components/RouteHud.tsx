import React, {useMemo} from 'react';
import {ActivityIndicator, View} from 'react-native';
import Svg, {Circle, Path} from 'react-native-svg';
import {routeErrorMessage} from '../api/routes';
import {makeProjector, polylinesToPath} from '../lib/campusSchematic';
import {formatDistance} from '../lib/nearbyList';
import {formatWalkTime} from '../lib/route';
import {INSTRUCTION_TEXT, NEAR_TURN_METERS, TURN_TEXT, type GuideState, type Pt} from '../lib/routeGuide';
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
 * 안내 카드 큰 글씨: 도착 / 경로로 이동 / 꺾이는 지점 가까이면 "왼쪽으로"·"오른쪽으로" / 그 외에는 휴대폰을 길 방향으로
 * 돌리라는 안내(직진·왼쪽으로…). 작은 글씨: 다음 꺾이는 지점까지 거리, 남은 거리·시간.
 */
export function guideText(state: GuideState, destinationName: string): {title: string; detail: string} {
  if (state.instruction === 'arrived') {
    return {title: `${destinationName} 도착`, detail: '안내를 종료해도 됩니다'};
  }
  const total = `${destinationName}까지 ${formatDistance(state.remainingMeters)} · ${formatWalkTime(state.remainingMeters / WALK_SPEED_MPS)}`;
  if (state.rejoining) {
    return {title: '경로로 이동', detail: `길에서 ${formatDistance(state.offRouteMeters)} 떨어져 있어요 · ${total}`};
  }
  const t = state.nextTurn;
  if (t && t.distanceMeters <= NEAR_TURN_METERS) {
    return {title: TURN_TEXT[t.direction], detail: total};
  }
  const next = t ? `${formatDistance(t.distanceMeters)} 앞에서 ${TURN_TEXT[t.direction]}` : '목적지까지 길을 따라 직진';
  return {title: INSTRUCTION_TEXT[state.instruction], detail: `${next} · ${total}`};
}

/**
 * AR 길안내 HUD(시안 "AR 길안내"): 위 안내 카드(방향·다음 꺾이는 지점·남은 거리), 아래 경로 미리보기·안내 종료.
 * 바닥에는 화면이 RoutePathLine 으로 실제 길을 그린다(예전의 바닥 꺾쇠 화살표는 모퉁이를 가로질러 없앴다).
 * 카드의 화살표는 길 위에서 정한 방향(GuideState.relativeAngle)을 가리킨다 — 모양은 디자인 시안으로 바꿀 예정.
 * 카메라·거리뷰 위의 오버레이일 뿐 카메라 세션을 소유하지 않는다(CAMERA-AR-LIFECYCLE).
 */
export function RouteHud({destinationName, route, state, here, error, top, bottom, onRetry, onEnd}: Props) {
  const arrived = state?.instruction === 'arrived';
  const angle = state?.relativeAngle ?? 0;
  const text = state ? guideText(state, destinationName) : null;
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
          {text ? (
            <>
              <AppText weight="extrabold" size={30} lh={38}>
                {text.title}
              </AppText>
              <AppText weight="semibold" size={15} color={colors.textMuted}>
                {text.detail}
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

      <Glass radius={radius.sheet} style={{position: 'absolute', left: 12, right: 12, bottom, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12}}>
        <RoutePreview route={route} here={here} />
        <PillButton label="안내 종료" variant="dark" height={56} size={17} onPress={onEnd} style={{flex: 1}} />
      </Glass>
    </>
  );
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
