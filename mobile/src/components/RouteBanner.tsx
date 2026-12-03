import React from 'react';
import {ActivityIndicator, TouchableOpacity, View} from 'react-native';
import {routeErrorMessage} from '../api/routes';
import {awayText} from '../lib/campus';
import {formatWalkTime} from '../lib/route';
import {formatDistance} from '../lib/nearbyList';
import {colors, radius} from '../theme/tokens';
import type {WalkingRoute} from '../types/route';
import {AppText} from '../ui/AppText';
import {Glass} from '../ui/Glass';
import {CloseIcon, StairsIcon} from './icons';

interface Props {
  destinationName: string;
  route: WalkingRoute | undefined;
  error: unknown;
  /** 현재 위치를 몰라 캠퍼스 중심에서 출발한 경우 */
  fromCampusCenter: boolean;
  /** 캠퍼스에서 멀리 있으면 그 거리(m) */
  awayMeters?: number | null;
  top: number;
  onRetry: () => void;
  onClose: () => void;
}

/** 지도 위쪽의 길찾기 안내(거리·시간·계단·출처). 경로 선은 지도가 그린다. */
export function RouteBanner({destinationName, route, error, fromCampusCenter, awayMeters = null, top, onRetry, onClose}: Props) {
  return (
    <Glass radius={radius.sheet} style={{position: 'absolute', left: 12, right: 12, top, paddingVertical: 16, paddingLeft: 20, paddingRight: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 8}}>
      <View style={{flex: 1, gap: 4}}>
        <AppText weight="semibold" size={14} color={colors.textSub} numberOfLines={1}>
          {destinationName}까지
        </AppText>
        {route ? (
          <>
            <AppText weight="extrabold" size={30} lh={38}>
              {formatDistance(route.distanceMeters)} · {formatWalkTime(route.durationSeconds)}
            </AppText>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap'}}>
              <View style={{height: 28, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', gap: 6}}>
                <StairsIcon color={colors.primary} />
                <AppText weight="bold" size={13} color={colors.primary}>
                  {route.includesSteps ? '계단 포함' : '계단 없음'}
                </AppText>
              </View>
              <AppText size={11} color={colors.textSub}>
                출입구·통행 제한 미반영 · © OpenStreetMap
              </AppText>
            </View>
          </>
        ) : error ? (
          <View>
            <AppText size={13} color={colors.danger} style={{marginTop: 4}}>
              {routeErrorMessage(error)}
            </AppText>
            <TouchableOpacity onPress={onRetry} accessibilityRole="button" style={{paddingVertical: 8}}>
              <AppText weight="bold" size={14} color={colors.primary}>
                다시 시도
              </AppText>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 8}}>
            <ActivityIndicator size="small" color={colors.primary} />
            <AppText size={13} color={colors.textSub}>
              경로를 찾는 중…
            </AppText>
          </View>
        )}
        {fromCampusCenter ? (
          <AppText size={12} color={colors.warn} style={{marginTop: 2}}>
            {awayMeters !== null
              ? `캠퍼스에서 ${awayText(awayMeters)} 떨어져 있어 캠퍼스 중심에서 출발하는 경로를 보여 드려요.`
              : '현재 위치를 확인하지 못해 캠퍼스 중심에서 출발합니다.'}
          </AppText>
        ) : null}
      </View>
      <TouchableOpacity
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="길찾기 끝내기"
        style={{width: 44, height: 44, borderRadius: radius.pill, backgroundColor: 'rgba(17,24,39,0.06)', alignItems: 'center', justifyContent: 'center'}}>
        <CloseIcon />
      </TouchableOpacity>
    </Glass>
  );
}
