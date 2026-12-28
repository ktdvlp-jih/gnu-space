import React, {useCallback, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, {Marker, PROVIDER_GOOGLE} from 'react-native-maps';
import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import type {CompositeNavigationProp} from '@react-navigation/native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {BuildingSheet} from '../components/BuildingSheet';
import {CampusSchematicMap} from '../components/CampusSchematicMap';
import {LayersIcon, LocateIcon, ScanIcon} from '../components/icons';
import {NaverCampusMap} from '../components/NaverCampusMap';
import {NearbyPanel} from '../components/NearbyPanel';
import {RouteBanner} from '../components/RouteBanner';
import {NAVER_NATIVE_MAP_ENABLED} from '../config/naver';
import {useBuildings, useNearbyBuildings} from '../hooks/useBuildings';
import {buildNearbyCards, formatDistance} from '../lib/nearbyList';
import {useRoute} from '../hooks/useRoute';
import {MAP_SENSOR_POLL_MS, useSensors} from '../hooks/useSensors';
import {awayFromCampus, awayText} from '../lib/campus';
import {smoothAzimuth} from '../lib/arHeading';
import {useSessionActive} from '../hooks/useSessionActive';
import {useUserLocation} from '../hooks/useUserLocation';
import type {MainTabParamList, RootStackParamList} from '../navigation/types';
import type {BuildingSummary} from '../types/building';
import {useAppStore} from '../store/useAppStore';
import {colors, radius} from '../theme/tokens';
import {Glass} from '../ui/Glass';
import {PillButton} from '../ui/PillButton';
import {useFloatingInsets} from '../ui/useFloatingInsets';
import {useExploreTop} from './ExploreScreen';

/** 목록이 없을 때 매번 새 배열을 만들지 않는다(지도·시트가 불필요하게 다시 그려지지 않게) */
const NO_BUILDINGS: BuildingSummary[] = [];
/** 건물 시트 기본 단계 높이(px, 처음 재기 전 추정) */
const BUILDING_SHEET_HEIGHT = 200;

const GNU_CAMPUS = {
  latitude: 35.1532,
  longitude: 128.0986,
  latitudeDelta: 0.012,
  longitudeDelta: 0.012,
};

type Nav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Explore'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function MapScreen() {
  const navigation = useNavigation<Nav>();
  const {data: buildings, isLoading, isError, refetch} = useBuildings();
  // 길찾기 중에는 위치를 계속 따라가고(화면이 활성일 때만), 평소에는 한 번만 읽는다
  const routeTargetId = useAppStore(s => s.routeTargetId);
  const setRouteTargetId = useAppStore(s => s.setRouteTargetId);
  const routing = routeTargetId !== null;
  const active = useSessionActive();
  const {location} = useUserLocation(routing, !routing || active);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // 바라보는 방향(나침반). 화면이 활성일 때만 읽고, 나침반이 없으면(시뮬레이터) 표시하지 않는다.
  // 건물 시트가 열려 있는 동안은 읽지 않는다 — 0.2초마다의 갱신이 지도를 다시 그려 시트 끌기를 방해하지 않게.
  const {sensor} = useSensors(active && selectedId === null, undefined, MAP_SENSOR_POLL_MS);
  const smoothed = useRef<number | null>(null);
  const heading = useMemo(() => {
    const h = sensor.heading;
    if (h === undefined || h < 0) {
      smoothed.current = null;
      return null;
    }
    smoothed.current = smoothAzimuth(smoothed.current, h, 0.35);
    return Math.round(smoothed.current);
  }, [sensor.heading]);
  // 네이버 SDK 인증에 실패하면 Apple/Google 지도로 전환한다(앱이 빈 화면이 되지 않게)
  const [naverFailed, setNaverFailed] = useState(false);
  const onNaverAuthFailed = useCallback(() => setNaverFailed(true), []);
  // 하이브리드: 실제 지도(네이버) ↔ 캠퍼스 도식(자체 벡터). 건물을 누르면 요약 시트가 올라온다.
  const [style, setStyle] = useState<'map' | 'schematic'>('map');
  const setExploreMode = useAppStore(s => s.setExploreMode);
  const {top, tabBottom, aboveTabBar} = useFloatingInsets();
  const exploreTop = useExploreTop();
  // 주변 건물 시트 높이(접기·펼치기에 따라 바뀜) — 도식 지도의 확대 버튼·출처를 그 위에 둔다
  const [panelHeight, setPanelHeight] = useState(300);
  const [schematicFocus, setSchematicFocus] = useState<number | undefined>(undefined);
  const [focus, setFocus] = useState<{latitude: number; longitude: number; nonce: number} | null>(null);
  // 캠퍼스에서 멀리 있으면(예: 다른 도시) 지도·주변 목록·길찾기 출발은 캠퍼스 중심 기준으로 한다
  const away = awayFromCampus(location);
  const campusLocation = away === null ? location : null;
  const center = campusLocation ?? GNU_CAMPUS;
  const awayNote = away === null ? undefined : `현재 위치가 캠퍼스에서 ${awayText(away)} 떨어져 있어 캠퍼스 중심 기준으로 보여 드려요.`;
  const {data: nearby, isLoading: nearbyLoading} = useNearbyBuildings(center.latitude, center.longitude, 500);
  // 가장 가까운 5곳만 지도에 이름+거리 라벨을 크게 보여 준다
  const labels = useMemo(() => {
    const out: Record<number, string> = {};
    buildNearbyCards(nearby ?? [], buildings ?? [])
      .slice(0, 5)
      .forEach(c => {
        out[c.id] = formatDistance(c.distanceMeters);
      });
    return out;
  }, [nearby, buildings]);
  const routeQuery = useRoute(center, routeTargetId);
  const route = routing ? routeQuery.data ?? null : null;
  const startRoute = useCallback(
    (id: number) => {
      setSelectedId(null); // 지도가 보이도록 건물 시트를 닫는다
      setRouteTargetId(id);
    },
    [setRouteTargetId],
  );
  const selected = useMemo(
    () => (buildings ?? []).find(b => b.id === selectedId) ?? null,
    [buildings, selectedId],
  );
  // 건물 시트에 넘기는 함수는 고정한다(시트 내용이 지도 화면의 갱신마다 다시 그려지지 않게)
  const requestVirtualSite = useAppStore(s => s.requestVirtualSite);
  // 바닥 시트는 한 번에 하나: 건물을 고르면 주변 건물 시트는 감추고(내리지 않음) 건물 시트를 띄운다.
  // 건물 시트가 닫히기 시작하면 주변 건물 시트를 바로 다시 보인다 — 접어 둔 단계·스크롤·칩 그대로(처음 화면으로 다시 올라오지 않는다).
  const [buildingClosing, setBuildingClosing] = useState(false);
  const closeSheet = useCallback(() => {
    setBuildingClosing(false);
    setSelectedId(null);
  }, []);
  const onBuildingClosing = useCallback(() => setBuildingClosing(true), []);
  // 건물 시트 높이(미니·기본·전체) — 건물 시트가 떠 있는 동안 도식 지도의 확대 버튼·출처를 그 위에 둔다
  const [buildingHeight, setBuildingHeight] = useState(BUILDING_SHEET_HEIGHT);
  const onBuildingHeight = useCallback((height: number) => {
    if (Number.isFinite(height) && height > 0) {
      setBuildingHeight(height);
    }
  }, []);
  const selectBuilding = useCallback((id: number) => {
    setBuildingClosing(false);
    setSelectedId(id);
  }, []);
  const openFloors = useCallback((id: number) => navigation.navigate('BuildingDetail', {buildingId: id}), [navigation]);
  const routeToSelected = useCallback(() => {
    if (selected) {
      startRoute(selected.id);
    }
  }, [selected, startRoute]);
  const openSelectedDetail = useCallback(() => {
    if (selected) {
      navigation.navigate('BuildingDetail', {buildingId: selected.id});
    }
  }, [selected, navigation]);
  const openSelectedAr = useCallback(() => {
    if (selected) {
      requestVirtualSite({name: selected.name, latitude: selected.latitude, longitude: selected.longitude});
      setSelectedId(null);
      setExploreMode('ar-virtual');
    }
  }, [selected, requestVirtualSite, setExploreMode]);
  const onPanelHeight = useCallback((height: number) => {
    if (Number.isFinite(height) && height > 0) {
      setPanelHeight(height);
    }
  }, []);

  const initialRegion = useMemo(
    () =>
      campusLocation
        ? {...campusLocation, latitudeDelta: 0.008, longitudeDelta: 0.008}
        : GNU_CAMPUS,
    [campusLocation],
  );

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <ActivityIndicator size="large" color="#0066cc" />
      </View>
    );
  }

  if (isError) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text className="text-[16px] text-[#c00] mb-2">건물 목록을 불러오지 못했습니다.</Text>
        <Text className="text-[13px] text-[#888] mb-4">API_BASE_URL / Backend(:8080) 확인</Text>
        <TouchableOpacity className="bg-[#0066cc] px-4 py-2.5 rounded-lg" onPress={() => refetch()}>
          <Text className="text-white font-semibold">다시 시도</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 키가 있으면 네이버 지도(네이티브 SDK), 없거나 인증 실패면 기존 지도(Apple/Google)
  const useNaver = NAVER_NATIVE_MAP_ENABLED && !naverFailed;
  if (useNaver) {
    const destinationName = (buildings ?? []).find(b => b.id === routeTargetId)?.name ?? '목적지';
    return (
      <View style={{flex: 1}}>
        {style === 'schematic' ? (
          <CampusSchematicMap
            buildings={buildings ?? NO_BUILDINGS}
            selectedId={selectedId ?? routeTargetId}
            route={route}
            here={location}
            heading={heading}
            focusNonce={schematicFocus}
            onOutOfRange={() => Alert.alert('내 위치', '현재 위치가 캠퍼스 도식 지도 범위 밖입니다.')}
            insetTop={exploreTop}
            insetBottom={routing ? tabBottom + 140 : aboveTabBar + (selected ? buildingHeight : panelHeight)}
            onSelect={b => selectBuilding(b.id)}
          />
        ) : (
          <NaverCampusMap
            buildings={buildings ?? NO_BUILDINGS}
            center={center}
            labels={labels}
            selectedId={selectedId ?? routeTargetId}
            route={route}
            focus={focus}
            here={location}
            heading={heading}
            logoTop={routing ? top + 220 : exploreTop}
            onSelect={selectBuilding}
            onAuthFailed={onNaverAuthFailed}
          />
        )}

        {/* 오른쪽 세로 버튼 묶음: 지도 전환 / 내 위치 / AR */}
        {routing ? null : (
          <Glass radius={radius.pill} style={{position: 'absolute', top: exploreTop, right: 16, width: 48, paddingVertical: 2, alignItems: 'center'}}>
            <MapButton
              label={style === 'map' ? '캠퍼스 도식 지도로 전환' : '네이버 지도로 전환'}
              onPress={() => setStyle(st => (st === 'map' ? 'schematic' : 'map'))}>
              <LayersIcon color={style === 'schematic' ? colors.primary : colors.text} />
            </MapButton>
            <Divider />
            <MapButton
              label="내 위치로 이동"
              onPress={() => {
                if (away !== null) {
                  Alert.alert('내 위치', `현재 위치가 캠퍼스에서 ${awayText(away)} 떨어져 있어 캠퍼스 지도에 표시할 수 없습니다.`);
                } else if (style === 'map') {
                  setFocus({...center, nonce: Date.now()});
                } else if (location) {
                  setSchematicFocus(Date.now());
                } else {
                  Alert.alert('내 위치', '현재 위치를 확인할 수 없습니다. 위치 권한을 확인하세요.');
                }
              }}>
              <LocateIcon color={colors.primary} />
            </MapButton>
          </Glass>
        )}

        {routing ? (
          <>
            <RouteBanner
              destinationName={destinationName}
              route={route ?? undefined}
              error={routeQuery.error}
              fromCampusCenter={campusLocation === null}
              awayMeters={away}
              top={top + 8}
              onRetry={() => routeQuery.refetch()}
              onClose={() => setRouteTargetId(null)}
            />
            <Glass radius={radius.sheet} style={{position: 'absolute', left: 12, right: 12, bottom: tabBottom, padding: 12, gap: 8}}>
              {/* 캠퍼스에서 멀면 현장 AR 안내는 쓸 수 없으니 가상 걷기만 보여 준다 */}
              {away === null ? (
                <>
                  <PillButton
                    label="AR로 안내받기"
                    height={56}
                    size={17}
                    icon={<ScanIcon color="#fff" />}
                    onPress={() => setExploreMode('ar')}
                    style={{shadowColor: colors.primary, shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: {width: 0, height: 8}}}
                  />
                  <PillButton label="가상으로 미리 걷기" variant="soft" height={44} size={14} onPress={() => setExploreMode('ar-virtual')} />
                </>
              ) : (
                <PillButton label="가상으로 미리 걷기" height={56} size={17} icon={<ScanIcon color="#fff" />} onPress={() => setExploreMode('ar-virtual')} />
              )}
            </Glass>
          </>
        ) : (
          <NearbyPanel
            nearby={nearby}
            buildings={buildings ?? NO_BUILDINGS}
            loading={nearbyLoading}
            top={exploreTop}
            bottom={aboveTabBar}
            onSelect={selectBuilding}
            onOpenFloors={openFloors}
            onRoute={startRoute}
            onHeight={onPanelHeight}
            note={awayNote}
            hidden={selected !== null && !buildingClosing}
          />
        )}
        {selected && !routing ? (
          <BuildingSheet
            key={selected.id}
            building={selected}
            top={exploreTop}
            bottom={aboveTabBar}
            onClose={closeSheet}
            onClosing={onBuildingClosing}
            onHeight={onBuildingHeight}
            onRoute={routeToSelected}
            onOpenDetail={openSelectedDetail}
            onOpenAr={openSelectedAr}
            backLabel={`주변 건물 ${nearby?.length ?? 0}개`}
          />
        ) : null}
      </View>
    );
  }

  return (
    <MapView
      style={{flex: 1}} // 서드파티 컴포넌트는 className 대신 style 사용
      provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
      initialRegion={initialRegion}
      showsUserLocation
      showsMyLocationButton>
      {(buildings ?? []).map(b => (
        <Marker
          key={b.id}
          coordinate={{latitude: b.latitude, longitude: b.longitude}}
          title={b.name}
          description={b.college ?? undefined}
          onCalloutPress={() =>
            navigation.navigate('BuildingDetail', {buildingId: b.id})
          }
        />
      ))}
    </MapView>
  );
}

function MapButton({label, onPress, children}: {label: string; onPress: () => void; children: React.ReactNode}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{width: 48, height: 48, alignItems: 'center', justifyContent: 'center'}}>
      {children}
    </TouchableOpacity>
  );
}

function Divider() {
  return <View style={{width: 24, height: 1, backgroundColor: 'rgba(17,24,39,0.1)'}} />;
}

