import React from 'react';
import {ScrollView, TouchableOpacity, View} from 'react-native';
import {useFloorInfo} from '../hooks/useBuildings';
import {attribution, hasFloorInfo} from '../lib/floorInfo';
import {colors, radius} from '../theme/tokens';
import type {BuildingSummary} from '../types/building';
import {AppText} from '../ui/AppText';
import {BuildingPhoto} from '../ui/BuildingPhoto';
import {Glass} from '../ui/Glass';
import {PillButton} from '../ui/PillButton';
import {CloseIcon, RouteIcon, WifiIcon} from './icons';

interface Props {
  building: BuildingSummary;
  bottom: number;
  onClose: () => void;
  onOpenDetail: () => void;
  onRoute: () => void;
}

/** 지도 위에 떠 있는 건물 요약 시트. 층별 안내는 수집 데이터가 있을 때만 보여 준다. */
export function BuildingSheet({building, bottom, onClose, onOpenDetail, onRoute}: Props) {
  const {data: info} = useFloorInfo(building.id);
  const floors = hasFloorInfo(info) ? info.floors.slice(0, 6) : [];
  return (
    <Glass radius={radius.sheet} style={{position: 'absolute', left: 12, right: 12, bottom, maxHeight: '58%', padding: 16, gap: 12}}>
      <View style={{flexDirection: 'row', gap: 12, alignItems: 'flex-start'}}>
        <BuildingPhoto url={building.imageUrl} size="thumb" style={{width: 64, height: 64, borderRadius: radius.thumb}} />
        <View style={{flex: 1}}>
          <AppText weight="extrabold" size={22} lh={30}>
            {building.name}
          </AppText>
          <AppText size={14} color={colors.textSub}>
            {building.college ?? '기타'} · {building.legacyBuildNum}동
          </AppText>
        </View>
        <TouchableOpacity
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="건물 정보 닫기"
          style={{width: 44, height: 44, borderRadius: radius.pill, backgroundColor: 'rgba(17,24,39,0.06)', alignItems: 'center', justifyContent: 'center'}}>
          <CloseIcon />
        </TouchableOpacity>
      </View>
      {building.wifi ? (
        <View style={{flexDirection: 'row'}}>
          <View style={{height: 32, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', gap: 6}}>
            <WifiIcon color={colors.primary} />
            <AppText weight="bold" size={13} color={colors.primary}>
              와이파이
            </AppText>
          </View>
        </View>
      ) : null}
      <View style={{flexDirection: 'row', gap: 8}}>
        <PillButton label="길찾기" height={52} size={16} icon={<RouteIcon color="#fff" />} onPress={onRoute} style={{flex: 1}} />
        <PillButton label="상세 보기" variant="soft" height={52} size={16} onPress={onOpenDetail} style={{flex: 1}} />
      </View>
      {floors.length > 0 ? (
        <ScrollView style={{flexGrow: 0}}>
          <AppText weight="extrabold" size={16} style={{marginBottom: 4}}>
            층별 안내
          </AppText>
          {floors.map(f => (
            <View key={f.label} style={{flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: colors.line}}>
              <AppText weight="bold" size={13} color={colors.primary} style={{width: 64}}>
                {f.label}
              </AppText>
              <AppText size={13} style={{flex: 1}}>
                {f.items.join(' · ')}
              </AppText>
            </View>
          ))}
          {info ? (
            <AppText size={11} color={colors.textSub} style={{marginTop: 6}}>
              {attribution(info)}
            </AppText>
          ) : null}
        </ScrollView>
      ) : null}
    </Glass>
  );
}
