import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Linking, ScrollView, TouchableOpacity, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {BackIcon, PinIcon, RouteIcon, ScanIcon, WifiIcon} from '../components/icons';
import {NAVER_PANORAMA_ENABLED} from '../config/naver';
import {useBuilding, useFloorInfo} from '../hooks/useBuildings';
import {attribution, hasFloorInfo} from '../lib/floorInfo';
import type {RootStackParamList} from '../navigation/types';
import {useAppStore} from '../store/useAppStore';
import {colors, radius, shadow} from '../theme/tokens';
import {AppText} from '../ui/AppText';
import {BuildingPhoto} from '../ui/BuildingPhoto';
import {Chip} from '../ui/Chip';
import {Glass} from '../ui/Glass';
import {PillButton} from '../ui/PillButton';
import {useFloatingInsets} from '../ui/useFloatingInsets';

type Props = NativeStackScreenProps<RootStackParamList, 'BuildingDetail'>;

const HERO = 300;

/** 건물 상세(시안): 큰 사진 위로 겹치는 시트 — 이름·구분·와이파이, 길찾기/AR로 보기, 층별 안내, 학과·호실, 더 보기 */
export function BuildingDetailScreen({route, navigation}: Props) {
  const {buildingId} = route.params;
  const {data: building, isLoading, isError, refetch} = useBuilding(buildingId);
  const {data: floorInfo} = useFloorInfo(buildingId);
  const {top} = useFloatingInsets();
  const setRouteTargetId = useAppStore(s => s.setRouteTargetId);
  const setExploreMode = useAppStore(s => s.setExploreMode);
  const requestVirtualSite = useAppStore(s => s.requestVirtualSite);
  const floors = hasFloorInfo(floorInfo) ? floorInfo.floors : [];
  const [floor, setFloor] = useState<string | null>(null);
  useEffect(() => {
    setFloor(floors[0]?.label ?? null);
    // 층 목록이 처음 도착했을 때만 첫 층을 고른다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floors.length]);

  const back = (
    <Glass radius={radius.pill} style={{position: 'absolute', top: top + 8, left: 16}}>
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        accessibilityRole="button"
        accessibilityLabel="뒤로"
        style={{width: 44, height: 44, alignItems: 'center', justifyContent: 'center'}}>
        <BackIcon />
      </TouchableOpacity>
    </Glass>
  );

  if (isLoading) {
    return (
      <View style={{flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg}}>
        <ActivityIndicator size="large" color={colors.primary} />
        {back}
      </View>
    );
  }

  if (isError || !building) {
    return (
      <View style={{flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, gap: 16}}>
        <AppText color={colors.textSub}>건물 정보를 불러오지 못했습니다.</AppText>
        <PillButton label="다시 시도" onPress={() => refetch()} style={{paddingHorizontal: 24}} />
        {back}
      </View>
    );
  }

  const goExplore = () => navigation.navigate('MainTabs', {screen: 'Explore'});
  const selected = floors.find(f => f.label === floor);

  return (
    <View style={{flex: 1, backgroundColor: colors.bg}}>
      <ScrollView contentContainerStyle={{paddingBottom: 48}}>
        <BuildingPhoto url={building.imageUrl} size="large" style={{width: '100%', height: HERO}} />
        <View style={{marginTop: -28, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, backgroundColor: colors.bg, padding: 20, gap: 16}}>
          <View style={{gap: 4}}>
            <AppText weight="extrabold" size={26} lh={34}>
              {building.name}
            </AppText>
            <AppText size={14} color={colors.textSub}>
              {building.college ?? '기타'} · {building.legacyBuildNum}동
            </AppText>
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
          {building.description ? (
            <AppText size={14} color={colors.textMuted} lh={21}>
              {building.description}
            </AppText>
          ) : null}
          <View style={{flexDirection: 'row', gap: 8}}>
            <PillButton
              label="길찾기"
              height={52}
              size={16}
              icon={<RouteIcon color="#fff" />}
              style={{flex: 1}}
              onPress={() => {
                setRouteTargetId(building.id);
                setExploreMode('map');
                goExplore();
              }}
            />
            {NAVER_PANORAMA_ENABLED ? (
              <PillButton
                label="AR로 보기"
                variant="soft"
                height={52}
                size={16}
                icon={<ScanIcon color={colors.primary} />}
                style={{flex: 1}}
                onPress={() => {
                  requestVirtualSite({name: building.name, latitude: building.latitude, longitude: building.longitude});
                  setExploreMode('ar-virtual');
                  goExplore();
                }}
              />
            ) : null}
          </View>

          {floors.length > 0 ? (
            <View style={{gap: 12}}>
              <AppText weight="extrabold" size={18} lh={26}>
                층별 안내
              </AppText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap: 8}}>
                {floors.map(f => (
                  <Chip key={f.label} label={f.label} selected={f.label === floor} onPress={() => setFloor(f.label)} />
                ))}
              </ScrollView>
              {floorInfo?.note ? (
                <AppText size={13} color={colors.textSub}>
                  {floorInfo.note}
                </AppText>
              ) : null}
              <View style={[{backgroundColor: colors.surface, borderRadius: radius.card, paddingHorizontal: 16}, shadow.card]}>
                {(selected?.items ?? []).map((item, i) => (
                  <View key={`${item}-${i}`} style={{paddingVertical: 14, borderTopWidth: i === 0 ? 0 : 0.5, borderTopColor: colors.line}}>
                    <AppText weight="semibold" size={15}>
                      {item}
                    </AppText>
                  </View>
                ))}
              </View>
              {floorInfo ? (
                <AppText size={12} color={colors.textSub}>
                  {attribution(floorInfo)}
                </AppText>
              ) : null}
            </View>
          ) : null}

          <View style={{gap: 12}}>
            <AppText weight="extrabold" size={18} lh={26}>
              학과 / 호실
            </AppText>
            {building.departments.length === 0 ? (
              <AppText color={colors.textSub}>등록된 학과 정보가 없습니다.</AppText>
            ) : (
              <View style={[{backgroundColor: colors.surface, borderRadius: radius.card, paddingHorizontal: 16}, shadow.card]}>
                {building.departments.map((d, i) => (
                  <View key={d.id} style={{paddingVertical: 12, borderTopWidth: i === 0 ? 0 : 0.5, borderTopColor: colors.line, gap: 4}}>
                    <TouchableOpacity
                      disabled={d.roomNumber == null}
                      accessibilityRole="button"
                      onPress={() => navigation.navigate('FloorPlan', {buildingId, roomNumber: d.roomNumber ?? undefined})}
                      style={{flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28}}>
                      {d.roomNumber != null ? <PinIcon size={14} color={colors.primary} /> : null}
                      <AppText weight="semibold" size={15} style={{flex: 1}}>
                        {d.roomNumber != null ? `${building.legacyBuildNum}동 ${d.roomNumber}호 · ` : ''}
                        {d.deptName}
                      </AppText>
                    </TouchableOpacity>
                    {d.webPage ? (
                      <TouchableOpacity onPress={() => Linking.openURL(d.webPage!)} accessibilityRole="link" style={{alignSelf: 'flex-start', paddingVertical: 4}}>
                        <AppText weight="bold" size={13} color={colors.primary}>
                          홈페이지
                        </AppText>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={[{backgroundColor: colors.surface, borderRadius: radius.card, paddingHorizontal: 16}, shadow.card]}>
            {[
              {label: '층별 내부 지도', onPress: () => navigation.navigate('FloorMap', {buildingId})},
              {label: '층별 도식 보기', onPress: () => navigation.navigate('FloorPlan', {buildingId})},
              ...(NAVER_PANORAMA_ENABLED ? [{label: '거리뷰로 보기', onPress: () => navigation.navigate('Panorama', {buildingId})}] : []),
            ].map((row, i) => (
              <TouchableOpacity
                key={row.label}
                onPress={row.onPress}
                accessibilityRole="button"
                style={{height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: i === 0 ? 0 : 0.5, borderTopColor: colors.line}}>
                <AppText weight="semibold" size={15}>
                  {row.label}
                </AppText>
                <AppText size={18} color={colors.textSub}>
                  ›
                </AppText>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
      {back}
    </View>
  );
}
