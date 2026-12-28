import React, {memo, useCallback, useMemo, useRef, useState} from 'react';
import {StyleSheet, View, type ListRenderItem} from 'react-native';
import {BottomSheetFlatList, TouchableOpacity} from '@gorhom/bottom-sheet';
import {ScrollView} from 'react-native-gesture-handler';
import {
  buildNearbyCards,
  formatDistance,
  matchesChip,
  NEARBY_CHIPS,
  type NearbyCard,
  type NearbyChip,
} from '../lib/nearbyList';
import {colors, radius} from '../theme/tokens';
import type {BuildingSummary, NearbyBuilding} from '../types/building';
import {AppText} from '../ui/AppText';
import {BuildingPhoto} from '../ui/BuildingPhoto';
import {CampusSheet, type CampusSheetHandle} from '../ui/CampusSheet';
import {Chip} from '../ui/Chip';
import {PillButton} from '../ui/PillButton';

interface Props {
  nearby: NearbyBuilding[] | undefined;
  buildings: BuildingSummary[];
  loading: boolean;
  /** 시트가 펼쳐질 수 있는 영역의 위·아래(화면 px) */
  top: number;
  bottom: number;
  onSelect: (buildingId: number) => void;
  onOpenFloors: (buildingId: number) => void;
  onRoute: (buildingId: number) => void;
  /** 시트 높이가 바뀔 때(접기·펼치기) — 지도가 가려지는 영역 계산에 쓴다 */
  onHeight?: (height: number) => void;
  /** 시트 위쪽에 보여 줄 안내(예: 캠퍼스에서 멀리 있음) */
  note?: string;
  /** 건물 시트가 이 자리를 쓰는 동안 감춘다(내리지 않음 — 닫히면 단계·스크롤·칩 그대로 바로 보인다) */
  hidden?: boolean;
}

/** 카드 한 줄 높이(사진 84 + 이름 24 + 버튼 44 + 간격·여백) */
const ROW = 188;
/** 칩 줄 높이(칩 40 + 위아래 여백) */
const CHIPS = 56;
/** 중간 단계에서 머리 부분 아래로 보이는 높이: 칩 + 카드 한 줄 + 다음 줄이 조금(목록이 더 있음을 보여 준다) */
const MIDDLE = CHIPS + ROW + 28;
/** 접힘(0) → 중간(1) → 전체(2, 모드 전환 아래까지 — 건물 시트의 펼침과 같은 높이) */
const STAGES = [MIDDLE, 'full'] as const;
/** 손잡이 옆 버튼: 지금 단계에서 누르면 일어날 일(손잡이 탭과 같다) */
const NEXT_LABEL = ['펼치기', '더 보기', '접기'];
const GRABBER_LABEL = ['주변 건물 시트 펼치기', '주변 건물 시트 전체 펼치기', '주변 건물 시트 접기'];

/**
 * 지도 위 "주변 건물 N개 · 거리순" 시트 — 칩 필터 + 2열 카드(길찾기·층별 안내).
 * 공통 시트(CampusSheet) 3단계: 접힘(제목 줄) → 중간(칩 + 카드 한 줄 남짓) → 전체(모드 전환 아래까지, 목록 전체 세로 스크롤).
 * 목록은 전체 단계에서만 스크롤되고, 맨 위에서 아래로 끌면 시트가 내려간다(건물 시트의 층 목록과 같다). 닫히지 않는다.
 * 손잡이 탭: 접힘 → 중간 → 전체 → 접힘.
 */
export const NearbyPanel = memo(function NearbyPanel({nearby, buildings, loading, top, bottom, onSelect, onOpenFloors, onRoute, onHeight, note, hidden = false}: Props) {
  const sheet = useRef<CampusSheetHandle>(null);
  const [chip, setChip] = useState<NearbyChip>('all');
  const [stage, setStage] = useState(1);
  const cards = useMemo(
    () => buildNearbyCards(nearby ?? [], buildings).filter(c => matchesChip(c, chip)),
    [nearby, buildings, chip],
  );
  const toggle = useCallback(() => sheet.current?.toggle(), []);
  const onIndexChange = useCallback(
    (index: number, height: number) => {
      setStage(index < 0 ? 0 : index);
      onHeight?.(height);
    },
    [onHeight],
  );

  const header = useMemo(
    () => (
      <View>
        <TouchableOpacity
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={GRABBER_LABEL[stage] ?? GRABBER_LABEL[0]}
          accessibilityHint="위아래로 밀어서 펼치거나 접을 수 있습니다"
          hitSlop={{top: 8, bottom: 8, left: 60, right: 60}}>
          <View style={styles.grabberHit}>
            <View style={styles.grabber} />
          </View>
        </TouchableOpacity>
        <View style={styles.titleRow}>
          <AppText weight="extrabold" size={17}>
            주변 건물 {nearby?.length ?? 0}개
          </AppText>
          <AppText weight="semibold" size={17} color={colors.textSub} style={styles.flex}>
            {' '}· 거리순
          </AppText>
          <TouchableOpacity onPress={toggle} accessibilityRole="button">
            <View style={styles.more}>
              <AppText weight="bold" size={14} color={colors.primary}>
                {NEXT_LABEL[stage] ?? NEXT_LABEL[0]}
              </AppText>
            </View>
          </TouchableOpacity>
        </View>
        {note ? (
          <AppText weight="semibold" size={12} color={colors.warn} style={styles.note}>
            {note}
          </AppText>
        ) : null}
      </View>
    ),
    [toggle, stage, nearby?.length, note],
  );

  const renderCard = useCallback<ListRenderItem<NearbyCard>>(
    ({item}) => <Card item={item} onSelect={onSelect} onRoute={onRoute} onOpenFloors={onOpenFloors} />,
    [onSelect, onRoute, onOpenFloors],
  );

  return (
    <CampusSheet ref={sheet} top={top} bottom={bottom} header={header} expanded={STAGES} initialIndex={1} onIndexChange={onIndexChange} hidden={hidden}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsBar} contentContainerStyle={styles.chips}>
        {NEARBY_CHIPS.map(c => (
          <Chip touchable={TouchableOpacity} key={c.key} label={c.label} selected={chip === c.key} onPress={() => setChip(c.key)} />
        ))}
      </ScrollView>
      <BottomSheetFlatList
        data={cards}
        numColumns={2}
        keyExtractor={(c: NearbyCard) => String(c.id)}
        renderItem={renderCard}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <AppText color={colors.textSub} style={styles.empty}>
            {loading ? '주변 건물을 찾는 중…' : '조건에 맞는 주변 건물이 없습니다.'}
          </AppText>
        }
      />
    </CampusSheet>
  );
});

interface CardProps {
  item: NearbyCard;
  onSelect: (id: number) => void;
  onRoute: (id: number) => void;
  onOpenFloors: (id: number) => void;
}

const Card = memo(function Card({item, onSelect, onRoute, onOpenFloors}: CardProps) {
  return (
    <View style={styles.cardCell}>
      <TouchableOpacity onPress={() => onSelect(item.id)} accessibilityRole="button" accessibilityLabel={`${item.name} ${formatDistance(item.distanceMeters)}`}>
        <View style={styles.card}>
          <BuildingPhoto url={item.imageUrl} size="thumb" style={styles.photo} />
          <View style={styles.cardTitle}>
            <AppText weight="extrabold" size={16} numberOfLines={1} style={styles.shrink}>
              {item.name}
            </AppText>
            <AppText weight="bold" size={13} color={colors.primary}>
              {formatDistance(item.distanceMeters)}
            </AppText>
          </View>
          <View style={styles.cardButtons}>
            <View style={styles.flex}>
              <PillButton touchable={TouchableOpacity} label="길찾기" onPress={() => onRoute(item.id)} style={styles.pill} />
            </View>
            <View style={styles.flexWide}>
              <PillButton touchable={TouchableOpacity} label="층별 안내" variant="soft" onPress={() => onOpenFloors(item.id)} style={styles.pill} />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  grabberHit: {alignItems: 'center', paddingTop: 12, paddingBottom: 4},
  grabber: {width: 36, height: 5, borderRadius: 3, backgroundColor: 'rgba(17,24,39,0.18)'},
  titleRow: {flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8},
  more: {height: 44, justifyContent: 'center', paddingHorizontal: 8},
  note: {paddingHorizontal: 16, paddingBottom: 6},
  flex: {flex: 1},
  flexWide: {flex: 1.2},
  chipsBar: {flexGrow: 0},
  chips: {gap: 8, paddingHorizontal: 16, paddingBottom: 12, paddingTop: 4},
  list: {paddingHorizontal: 12, paddingBottom: 16},
  empty: {textAlign: 'center', marginTop: 24},
  cardCell: {flex: 1, margin: 4},
  // 그림자 대신 테두리: 카드마다의 그림자는 시트가 움직이는 매 프레임 따로 그려져 끌기를 무겁게 한다
  card: {padding: 8, gap: 8, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: '#cfd6de'},
  photo: {width: '100%', height: 84, borderRadius: radius.thumb},
  cardTitle: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 4, gap: 4},
  shrink: {flexShrink: 1},
  cardButtons: {flexDirection: 'row', gap: 4},
  pill: {paddingHorizontal: 0},
});
