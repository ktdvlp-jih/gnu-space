import React, {memo, useCallback, useMemo, useRef, useState} from 'react';
import {StyleSheet, View, type LayoutChangeEvent, type ListRenderItem} from 'react-native';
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
import {BackIcon, CloseIcon, RouteIcon, ScanIcon, WifiIcon} from './icons';

interface Props {
  building: BuildingSummary;
  /** 시트가 펼쳐질 수 있는 영역의 위·아래(화면 px) — 위는 안전영역·모드 전환 아래, 아래는 탭바 위 */
  top: number;
  bottom: number;
  /** 시트가 완전히 사라진 뒤(아래로 밀어 닫기·✕·뒤로) */
  onClose: () => void;
  /** 닫히기 시작할 때 — 이 시트가 가리던 시트(주변 건물)를 바로 다시 보이게 해, 닫히는 동안 겹쳐 사라지게 한다 */
  onClosing?: () => void;
  onOpenDetail: () => void;
  onRoute: () => void;
  /** 두 번째 버튼: 'ar' = AR로 보기(지도), 'detail' = 상세 보기(이미 AR 화면일 때) */
  secondary?: 'ar' | 'detail';
  onOpenAr?: () => void;
  /** 단계가 바뀔 때 시트 높이(px, 전체 단계면 Infinity) — 지도의 확대 버튼·출처를 시트 위에 두는 데 쓴다 */
  onHeight?: (height: number) => void;
  /** 맨 위 "‹ 주변 건물 N개" — 누르면 닫고 원래 목록으로 돌아간다. 없으면(돌아갈 목록이 없는 화면) 표시하지 않는다 */
  backLabel?: string;
}

/**
 * 시트 안의 TouchableOpacity 는 Android 에서 제스처 라이브러리 것이라 `style` 이 안쪽 뷰에만 적용된다 —
 * `flex`·가로 배치는 바깥/안쪽 View 로 준다.
 *
 * 건물 정보 바텀시트(아이폰 지도 앱 방식) — 지도·AR 현장·AR 가상 공통. 전체(층별 안내) ↔ 기본(건물명·동·편의시설·길찾기/AR) ↔ 미니(제목 줄).
 * 아래로 밀면 미니까지만 내려가고(건물 선택 유지), 닫기는 ✕·"‹ 목록" 으로만 한다.
 * 끌기·판정·닫힘 애니메이션은 공통 시트(CampusSheet)가 한다. 층 목록은 펼친 뒤에 스크롤되고, 맨 위에서 아래로 끌면 접힌다.
 */
export const BuildingSheet = memo(function BuildingSheet({
  building,
  top,
  bottom,
  onClose,
  onClosing,
  onOpenDetail,
  onRoute,
  secondary = 'ar',
  onOpenAr,
  backLabel,
  onHeight,
}: Props) {
  const sheet = useRef<CampusSheetHandle>(null);
  const toggle = useCallback(() => sheet.current?.toggle(), []);
  // ✕·뒤로도 아래로 밀어 닫을 때와 같은 애니메이션으로 사라진 뒤 onClose
  const close = useCallback(() => sheet.current?.close(), []);
  const onIndexChange = useCallback(
    (index: number, height: number) => {
      if (index < 0) {
        onClosing?.();
      } else {
        if (index >= 2) {
          setFloorsReady(true);
        }
        onHeight?.(height);
      }
    },
    [onClosing, onHeight],
  );
  const onSecondary = secondary === 'detail' ? onOpenDetail : onOpenAr;
  // 머리 모양(높이)을 정하는 것: 와이파이 줄·"‹ 목록" 줄 유무. 같은 모양이면 잰 높이를 다시 쓴다(누를 때마다 재지 않고 바로 띄운다)
  const measureKey = `building:${building.wifi ? 1 : 0}:${backLabel ? 1 : 0}`;
  // 미니 단계 높이 = 머리의 제목 줄(사진·이름·✕)까지 — 아래로 밀면 여기까지만 내려가 건물 선택이 유지된다
  const [peek, setPeek] = useState<number | null>(() => peekCache.get(measureKey) ?? null);
  const onPeekLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const {y, height} = e.nativeEvent.layout;
      const h = Math.ceil(y + height + PEEK_BOTTOM_PAD);
      peekCache.set(measureKey, h);
      setPeek(prev => (prev === null || Math.abs(prev - h) > 1 ? h : prev));
    },
    [measureKey],
  );
  // 층별 안내 목록은 전체 단계에서만 보인다 — 시트가 다 올라온 뒤(또는 전체로 펼칠 때) 그린다. 띄우는 순간의 일을 줄여 빨리 올라오게.
  const [floorsReady, setFloorsReady] = useState(false);
  // 목록은 나중에 그려도 데이터는 지금 받기 시작한다(같은 요청은 TanStack Query 가 하나로 합친다)
  useFloorInfo(building.id);
  const onOpened = useCallback(() => setFloorsReady(true), []);
  const header = useMemo(
    () => (
      <SheetHeader
        building={building}
        onToggle={toggle}
        onClose={close}
        onRoute={onRoute}
        secondary={secondary}
        onSecondary={onSecondary}
        backLabel={backLabel}
        onPeekLayout={onPeekLayout}
      />
    ),
    [building, toggle, close, onRoute, secondary, onSecondary, backLabel, onPeekLayout],
  );

  // 단계: 미니(0, 제목 줄만) → 기본(1, 처음 열릴 때) → 전체(2, 층별 안내).
  // 아래로 밀면 미니에서 멈춘다(닫히지 않음) — 다시 올리면 같은 건물. 닫기는 ✕·"‹ 목록" 으로만.
  return (
    <CampusSheet
      ref={sheet}
      top={top}
      bottom={bottom}
      header={header}
      expanded="full"
      peek={peek}
      measureKey={measureKey}
      onOpened={onOpened}
      initialIndex={1}
      closable
      panDownToClose={false}
      onClosed={onClose}
      onIndexChange={onIndexChange}>
      {floorsReady ? <FloorList buildingId={building.id} onOpenDetail={onOpenDetail} /> : <View />}
    </CampusSheet>
  );
});

interface HeaderProps {
  building: BuildingSummary;
  onToggle: () => void;
  onClose: () => void;
  onRoute: () => void;
  secondary: 'ar' | 'detail';
  onSecondary?: () => void;
  backLabel?: string;
  /** 제목 줄의 배치 — 미니 단계 높이 계산 */
  onPeekLayout: (e: LayoutChangeEvent) => void;
}

/** 잰 미니 높이 기억(머리 모양별) — CampusSheet 의 머리 높이 기억과 같은 이유 */
const peekCache = new Map<string, number>();

/** 미니 단계에서 제목 줄 아래로 남기는 여백(px) — 머리의 줄 간격(12)보다 작아야 아래 버튼이 비치지 않는다 */
const PEEK_BOTTOM_PAD = 8;

/** 접힘 상태에서 보이는 머리 부분: 손잡이, (‹ 주변 건물), 건물명·구분·동, 편의시설, 길찾기/AR·상세 */
const SheetHeader = memo(function SheetHeader({building, onToggle, onClose, onRoute, secondary, onSecondary, backLabel, onPeekLayout}: HeaderProps) {
  return (
    <View style={styles.header}>
      <TouchableOpacity onPress={onToggle} accessibilityRole="button" accessibilityLabel="건물 정보 펼치기 또는 접기" style={styles.grabberHit}>
        <View style={styles.grabber} />
      </TouchableOpacity>
      {backLabel ? (
        <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel={`${backLabel} 목록으로 돌아가기`}>
          <View style={styles.back}>
            <BackIcon size={16} color={colors.primary} />
            <AppText weight="bold" size={14} color={colors.primary}>
              {backLabel}
            </AppText>
          </View>
        </TouchableOpacity>
      ) : null}
      <View style={styles.titleRow} onLayout={onPeekLayout}>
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
        {secondary === 'detail' ? (
          <View style={styles.flex}>
            <PillButton touchable={TouchableOpacity} label="상세 보기" variant="soft" height={52} size={16} onPress={onSecondary} />
          </View>
        ) : NAVER_PANORAMA_ENABLED && onSecondary ? (
          <View style={styles.flex}>
            <PillButton touchable={TouchableOpacity} label="AR로 보기" variant="soft" height={52} size={16} icon={<ScanIcon color={colors.primary} />} onPress={onSecondary} />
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
  back: {height: 32, flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', marginTop: -4},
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
