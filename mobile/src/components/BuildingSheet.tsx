import React, {memo, useCallback, useMemo, useRef, useState} from 'react';
import {StyleSheet, View, type ListRenderItem} from 'react-native';
import {BottomSheetFlatList, TouchableOpacity} from '@gorhom/bottom-sheet';
import {ScrollView} from 'react-native-gesture-handler';
import {NAVER_PANORAMA_ENABLED} from '../config/naver';
import {useFloorInfo} from '../hooks/useBuildings';
import {attribution, hasFloorInfo} from '../lib/floorInfo';
import {colors, radius} from '../theme/tokens';
import type {BuildingSummary, FloorInfoRow} from '../types/building';
import {AppText} from '../ui/AppText';
import {BuildingPhoto} from '../ui/BuildingPhoto';
import {CampusSheet, type CampusSheetHandle} from '../ui/CampusSheet';
import {Chip} from '../ui/Chip';
import {PillButton} from '../ui/PillButton';
import {CloseIcon, RouteIcon, ScanIcon, WifiIcon} from './icons';

interface Props {
  building: BuildingSummary;
  /** 시트가 펼쳐질 수 있는 영역의 위·아래(화면 px) — 위는 안전영역·모드 전환 아래, 아래는 탭바 위 */
  top: number;
  bottom: number;
  /** 시트가 완전히 사라진 뒤(아래로 밀어 닫기·✕) */
  onClose: () => void;
  onOpenDetail: () => void;
  onRoute: () => void;
  onOpenAr: () => void;
}

/**
 * 시트 안의 TouchableOpacity 는 Android 에서 제스처 라이브러리 것이라 `style` 이 안쪽 뷰에만 적용된다 —
 * `flex`·가로 배치는 바깥/안쪽 View 로 준다.
 *
 * 지도 위 건물 정보 바텀시트(아이폰 지도 앱 방식). 펼침(층별 안내) → 접힘(건물명·동·편의시설·길찾기/AR) → 닫힘.
 * 끌기·판정·닫힘 애니메이션은 공통 시트(CampusSheet)가 한다. 층 목록은 펼친 뒤에 스크롤되고, 맨 위에서 아래로 끌면 접힌다.
 */
export const BuildingSheet = memo(function BuildingSheet({building, top, bottom, onClose, onOpenDetail, onRoute, onOpenAr}: Props) {
  const sheet = useRef<CampusSheetHandle>(null);
  const toggle = useCallback(() => sheet.current?.toggle(), []);
  // ✕ 도 아래로 밀어 닫을 때와 같은 애니메이션으로 사라진 뒤 onClose
  const close = useCallback(() => sheet.current?.close(), []);
  const header = useMemo(
    () => <SheetHeader building={building} onToggle={toggle} onClose={close} onRoute={onRoute} onOpenAr={onOpenAr} />,
    [building, toggle, close, onRoute, onOpenAr],
  );

  return (
    <CampusSheet ref={sheet} top={top} bottom={bottom} header={header} expanded="full" closable onClosed={onClose}>
      <FloorList buildingId={building.id} onOpenDetail={onOpenDetail} />
    </CampusSheet>
  );
});

interface HeaderProps {
  building: BuildingSummary;
  onToggle: () => void;
  onClose: () => void;
  onRoute: () => void;
  onOpenAr: () => void;
}

/** 접힘 상태에서 보이는 머리 부분: 손잡이, 건물명·구분·동, 편의시설, 길찾기/AR */
const SheetHeader = memo(function SheetHeader({building, onToggle, onClose, onRoute, onOpenAr}: HeaderProps) {
  return (
    <View style={styles.header}>
      <TouchableOpacity onPress={onToggle} accessibilityRole="button" accessibilityLabel="건물 정보 펼치기 또는 접기" style={styles.grabberHit}>
        <View style={styles.grabber} />
      </TouchableOpacity>
      <View style={styles.titleRow}>
        <View style={styles.flex}>
          <TouchableOpacity onPress={onToggle} activeOpacity={0.7} accessibilityRole="button" accessibilityHint="누르면 층별 안내를 펼치거나 접습니다">
            <View style={styles.title}>
              <BuildingPhoto url={building.imageUrl} size="thumb" style={styles.photo} />
              <View style={styles.flex}>
                <AppText weight="extrabold" size={22} lh={30} numberOfLines={1}>
                  {building.name}
                </AppText>
                <AppText size={14} color={colors.textSub} numberOfLines={1}>
                  {building.college ?? '기타'} · {building.legacyBuildNum}동
                </AppText>
              </View>
            </View>
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="건물 정보 닫기" style={styles.close}>
          <CloseIcon />
        </TouchableOpacity>
      </View>
      {building.wifi ? (
        <View style={styles.tagRow}>
          <View style={styles.tag}>
            <WifiIcon color={colors.primary} />
            <AppText weight="bold" size={13} color={colors.primary}>
              와이파이
            </AppText>
          </View>
        </View>
      ) : null}
      <View style={styles.buttons}>
        <View style={styles.flex}>
          <PillButton touchable={TouchableOpacity} label="길찾기" height={52} size={16} icon={<RouteIcon color="#fff" />} onPress={onRoute} />
        </View>
        {NAVER_PANORAMA_ENABLED ? (
          <View style={styles.flex}>
            <PillButton touchable={TouchableOpacity} label="AR로 보기" variant="soft" height={52} size={16} icon={<ScanIcon color={colors.primary} />} onPress={onOpenAr} />
          </View>
        ) : null}
      </View>
    </View>
  );
});

const NO_FLOORS: FloorInfoRow[] = [];

/** 펼쳤을 때의 층별 안내: 층 선택 칩 + 고른 층의 시설(가상화 목록) + 출처·상세 보기 */
const FloorList = memo(function FloorList({buildingId, onOpenDetail}: {buildingId: number; onOpenDetail: () => void}) {
  const {data: info, isLoading} = useFloorInfo(buildingId);
  const floors = hasFloorInfo(info) ? info.floors : NO_FLOORS;
  const [picked, setPicked] = useState<string | null>(null);
  const current = floors.find(f => f.label === picked) ?? floors[0];
  const items = current?.items;

  const renderItem = useCallback<ListRenderItem<string>>(({item}) => <FloorItem text={item} />, []);

  return (
    <BottomSheetFlatList
      data={items ?? []}
      keyExtractor={(item: string, i: number) => `${i}-${item}`}
      renderItem={renderItem}
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        <View style={styles.floorHeader}>
          <AppText weight="extrabold" size={18} lh={26}>
            층별 안내
          </AppText>
          {floors.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {floors.map(f => (
                <Chip touchable={TouchableOpacity} key={f.label} label={f.label} selected={f === current} onPress={() => setPicked(f.label)} />
              ))}
            </ScrollView>
          ) : null}
          {info?.note ? (
            <AppText size={13} color={colors.textSub}>
              {info.note}
            </AppText>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <AppText size={14} color={colors.textSub} style={styles.empty}>
          {isLoading ? '층별 안내를 불러오는 중…' : '등록된 층별 안내가 없습니다.'}
        </AppText>
      }
      ListFooterComponent={
        <View style={styles.footer}>
          {hasFloorInfo(info) ? (
            <AppText size={11} color={colors.textSub}>
              {attribution(info)}
            </AppText>
          ) : null}
          <PillButton touchable={TouchableOpacity} label="상세 보기" variant="soft" height={48} size={15} onPress={onOpenDetail} />
        </View>
      }
    />
  );
});

const FloorItem = memo(function FloorItem({text}: {text: string}) {
  return (
    <View style={styles.item}>
      <AppText weight="semibold" size={15}>
        {text}
      </AppText>
    </View>
  );
});

const styles = StyleSheet.create({
  header: {paddingHorizontal: 16, paddingBottom: 16, gap: 12},
  grabberHit: {alignItems: 'center', paddingTop: 8, paddingBottom: 2},
  grabber: {width: 36, height: 5, borderRadius: 3, backgroundColor: 'rgba(17,24,39,0.18)'},
  titleRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 12},
  title: {flexDirection: 'row', gap: 12},
  photo: {width: 56, height: 56, borderRadius: radius.thumb},
  close: {width: 44, height: 44, borderRadius: radius.pill, backgroundColor: 'rgba(17,24,39,0.06)', alignItems: 'center', justifyContent: 'center'},
  tagRow: {flexDirection: 'row'},
  tag: {height: 32, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', gap: 6},
  buttons: {flexDirection: 'row', gap: 8},
  flex: {flex: 1},
  list: {paddingHorizontal: 16, paddingBottom: 20},
  floorHeader: {gap: 10, paddingTop: 4, paddingBottom: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line},
  chips: {gap: 8, paddingVertical: 2},
  item: {paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line},
  empty: {paddingVertical: 20},
  footer: {gap: 12, paddingTop: 12},
});
