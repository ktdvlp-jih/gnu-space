import React, {useMemo, useState} from 'react';
import {Animated, FlatList, LayoutAnimation, ScrollView, TouchableOpacity, View} from 'react-native';
import {
  buildNearbyCards,
  formatDistance,
  matchesChip,
  NEARBY_CHIPS,
  type NearbyCard,
  type NearbyChip,
} from '../lib/nearbyList';
import {colors, radius, shadow} from '../theme/tokens';
import type {BuildingSummary, NearbyBuilding} from '../types/building';
import {AppText} from '../ui/AppText';
import {BuildingPhoto} from '../ui/BuildingPhoto';
import {Chip} from '../ui/Chip';
import {Glass} from '../ui/Glass';
import {PillButton} from '../ui/PillButton';
import {useSheetSwipe} from '../ui/useSheetSwipe';

interface Props {
  nearby: NearbyBuilding[] | undefined;
  buildings: BuildingSummary[];
  loading: boolean;
  bottom: number;
  onSelect: (buildingId: number) => void;
  onOpenFloors: (buildingId: number) => void;
  onRoute: (buildingId: number) => void;
  /** 시트 높이가 바뀔 때(접기·펼치기) — 지도가 가려지는 영역 계산에 쓴다 */
  onHeight?: (height: number) => void;
  /** 시트 위쪽에 보여 줄 안내(예: 캠퍼스에서 멀리 있음) */
  note?: string;
}

/** 카드 한 줄 높이(사진 84 + 이름 24 + 버튼 44 + 간격·여백) */
const ROW = 188;

/**
 * 지도 위에 떠 있는 "주변 건물 N개 · 거리순" 시트 — 칩 필터 + 2열 카드(길찾기·층별 안내).
 * 손잡이: 접기(제목 줄만) ↔ 펼치기. 펼친 상태에서 '더 보기'로 카드 한 줄 ↔ 두 줄 반.
 */
export function NearbyPanel({nearby, buildings, loading, bottom, onSelect, onOpenFloors, onRoute, onHeight, note}: Props) {
  const [chip, setChip] = useState<NearbyChip>('all');
  const [open, setOpen] = useState(true);
  const [expanded, setExpanded] = useState(false);
  // 밀어 올리기: 접힘 → 보통 → 크게 / 밀어 내리기: 크게 → 보통 → 접힘
  const swipe = useSheetSwipe({
    onSwipeUp: () => (open ? setExpanded(true) : setOpen(true)),
    onSwipeDown: () => (expanded ? setExpanded(false) : setOpen(false)),
  });
  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen(o => !o);
  };
  const cards = useMemo(
    () => buildNearbyCards(nearby ?? [], buildings).filter(c => matchesChip(c, chip)),
    [nearby, buildings, chip],
  );

  const renderCard = ({item}: {item: NearbyCard}) => (
    <TouchableOpacity
      style={[{flex: 1, margin: 4, padding: 8, gap: 8, borderRadius: radius.card, backgroundColor: colors.surface}, shadow.card]}
      onPress={() => onSelect(item.id)}
      accessibilityRole="button"
      accessibilityLabel={`${item.name} ${formatDistance(item.distanceMeters)}`}>
      <BuildingPhoto url={item.imageUrl} size="thumb" style={{width: '100%', height: 84, borderRadius: radius.thumb}} />
      <View style={{flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 4, gap: 4}}>
        <AppText weight="extrabold" size={16} numberOfLines={1} style={{flexShrink: 1}}>
          {item.name}
        </AppText>
        <AppText weight="bold" size={13} color={colors.primary}>
          {formatDistance(item.distanceMeters)}
        </AppText>
      </View>
      <View style={{flexDirection: 'row', gap: 4}}>
        <PillButton label="길찾기" onPress={() => onRoute(item.id)} style={{flex: 1, paddingHorizontal: 0}} />
        <PillButton label="층별 안내" variant="soft" onPress={() => onOpenFloors(item.id)} style={{flex: 1.2, paddingHorizontal: 0}} />
      </View>
    </TouchableOpacity>
  );

  return (
    <Animated.View style={[{position: 'absolute', left: 12, right: 12, bottom}, swipe.dragStyle]}>
    <Glass
      radius={radius.sheet}
      onLayout={e => onHeight?.(e.nativeEvent.layout.height)}
      style={{paddingTop: 4, paddingBottom: open ? 12 : 8}}>
      <View {...swipe.panHandlers}>
        <TouchableOpacity
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={open ? '주변 건물 시트 접기' : '주변 건물 시트 펼치기'}
          accessibilityHint="위아래로 밀어서 펼치거나 접을 수 있습니다"
          hitSlop={{top: 8, bottom: 8, left: 60, right: 60}}
          style={{alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 40}}>
          <View style={{width: 36, height: 5, borderRadius: 3, backgroundColor: 'rgba(17,24,39,0.18)'}} />
        </TouchableOpacity>
        <View style={{flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8}}>
          <AppText weight="extrabold" size={17}>
            주변 건물 {nearby?.length ?? 0}개
          </AppText>
          <AppText weight="semibold" size={17} color={colors.textSub} style={{flex: 1}}>
            {' '}· 거리순
          </AppText>
          {open ? (
            <TouchableOpacity
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                setExpanded(x => !x);
              }}
              accessibilityRole="button"
              style={{height: 44, justifyContent: 'center', paddingHorizontal: 8}}>
              <AppText weight="bold" size={14} color={colors.primary}>
                {expanded ? '줄이기' : '더 보기'}
              </AppText>
            </TouchableOpacity>
          ) : (
            <View style={{height: 44}} />
          )}
        </View>
        {note ? (
          <AppText weight="semibold" size={12} color={colors.warn} style={{paddingHorizontal: 16, paddingBottom: 6}}>
            {note}
          </AppText>
        ) : null}
      </View>
      {open ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap: 8, paddingHorizontal: 16, paddingBottom: 12, paddingTop: 4}}>
            {NEARBY_CHIPS.map(c => (
              <Chip key={c.key} label={c.label} selected={chip === c.key} onPress={() => setChip(c.key)} />
            ))}
          </ScrollView>
          <FlatList
            style={{height: expanded ? ROW * 2.5 : ROW, paddingHorizontal: 12}}
            data={cards}
            numColumns={2}
            keyExtractor={c => String(c.id)}
            renderItem={renderCard}
            ListEmptyComponent={
              <AppText color={colors.textSub} style={{textAlign: 'center', marginTop: 24}}>
                {loading ? '주변 건물을 찾는 중…' : '조건에 맞는 주변 건물이 없습니다.'}
              </AppText>
            }
          />
        </>
      ) : null}
    </Glass>
    </Animated.View>
  );
}
