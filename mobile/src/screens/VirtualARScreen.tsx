import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Dimensions, PanResponder, StyleSheet, View} from 'react-native';
import {TouchableOpacity} from '@gorhom/bottom-sheet';
import {FlatList} from 'react-native-gesture-handler';
import {ArOverlay, distanceBackground} from '../components/ArOverlay';
import {BuildingSheet} from '../components/BuildingSheet';
import {DISTANCE_CHIPS_HEIGHT, DistanceChips} from '../components/DistanceChips';
import {FovControl} from '../components/FovControl';
import {CompassIcon, PinIcon} from '../components/icons';
import {KindIcon} from '../components/KindIcon';
import {PanoramaView} from '../components/PanoramaView';
import {RouteHud} from '../components/RouteHud';
import {RoutePathLine} from '../components/RoutePathLine';
import {VirtualMiniMap} from '../components/VirtualMiniMap';
import {AR_FOV_CONTROL_ENABLED, DEFAULT_MAX_DISTANCE, MAX_LABELS, PANORAMA_DEFAULT_FOV, PANORAMA_FOV_LONG_EDGE_BASIS} from '../config/ar';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';
import {AR_CONTROLS_TOGGLE_SIZE, ArControlsToggle} from '../components/ArControlsToggle';
import {applyFovAdjust, panoramaHorizontalFov} from '../lib/fov';
import {NAVER_NATIVE_MAP_ENABLED, NAVER_PANORAMA_ENABLED} from '../config/naver';
import {useBuildings, useContainingBuilding} from '../hooks/useBuildings';
import {useRouteGuide} from '../hooks/useRouteGuide';
import {bearingDegrees} from '../hooks/useSensors';
import {wrap360} from '../lib/arHeading';
import {computeOverlays, containingLabel, HYST_METERS, MIN_SCALE} from '../lib/arOverlay';
import {type PanoLabelSet} from '../lib/panorama';
import {haversineMeters, nearbyFromBuildings} from '../lib/geo';
import {buildingKind, buildNearbyCards, formatDistance, type NearbyCard} from '../lib/nearbyList';
import {useAppStore} from '../store/useAppStore';
import {colors, radius} from '../theme/tokens';
import {AppText} from '../ui/AppText';
import {BuildingPhoto} from '../ui/BuildingPhoto';
import {CampusSheet, type CampusSheetHandle} from '../ui/CampusSheet';
import {Chip} from '../ui/Chip';
import {Glass} from '../ui/Glass';
import {useFloatingInsets} from '../ui/useFloatingInsets';
import {useExploreTop} from './ExploreScreen';

/** 가좌캠퍼스 중심(기본 가상 위치) */
const CAMPUS_CENTER = {name: '캠퍼스 중심', latitude: 35.1532, longitude: 128.0986};
const DEG_PER_PX = 0.25;
/** 위치를 고른 뒤 거리뷰가 새 지점을 알려 주지 않으면(같은 지점) 이 시간 뒤 지금 지점을 도착으로 본다 */
const ARRIVAL_TIMEOUT_MS = 5000;
/** 고른 곳과 촬영 지점이 이보다 멀면 그 사실을 알려 준다 */
const FAR_ARRIVAL_METERS = 100;
/** 고른 지점이 촬영 지점에서 이보다 가까우면 방향을 돌리지 않는다 */
const FACE_MIN_METERS = 5;
/** 펼친 하단 시트에서 머리 부분 아래로 보이는 높이(가로 카드·칩 목록, px) */
const SHEET_LIST_HEIGHT = 112;
/** 펼친 하단 시트 높이(px, 처음 재기 전 추정) — 라벨이 시트 밑으로 들어가지 않게 구간 계산에 쓴다 */
const SHEET_HEIGHT = 192;
/** 길안내 중 아래 종료 시트 높이(px) */
const HUD_SHEET_HEIGHT = 100;

type PanoState = 'on' | 'off';

/**
 * 가상 현장 AR — 현장에 가지 않고 위치를 고르고 시점을 돌려 AR 오버레이를 확인한다.
 * 카메라·AR 세션·GPS·센서를 쓰지 않는다(카메라 소유자 없음).
 * 배경: 네이버 거리뷰(키가 있고 커버리지가 있을 때) / 없으면 시뮬레이션 배경 + 드래그 회전.
 */
export function VirtualARScreen() {
  const [site, setSite] = useState(CAMPUS_CENTER);
  const [azimuth, setAzimuth] = useState(0);
  const [turnTo, setTurnTo] = useState<{azimuth: number; nonce: number} | null>(null);
  const [showSites, setShowSites] = useState(false);
  // 하단 시트(공통 시트): 펼침/접힘과 그 높이는 단계가 바뀌기 시작할 때 한 번만 받는다(끄는 동안에는 다시 그리지 않는다)
  const sheet = useRef<CampusSheetHandle>(null);
  const [sheetOpen, setSheetOpen] = useState(true);
  const [sheetHeight, setSheetHeight] = useState(SHEET_HEIGHT);
  const onSheetIndex = useCallback((index: number, height: number) => {
    setSheetOpen(index > 0);
    setSheetHeight(height);
  }, []);
  const [pano, setPano] = useState<PanoState>(NAVER_PANORAMA_ENABLED ? 'on' : 'off');
  // 키가 없어서 거리뷰를 못 쓰는 경우를 화면에 분명히 알린다(조용히 시뮬레이션만 보이면 고장으로 오해한다)
  const [panoNote, setPanoNote] = useState<string | null>(
    NAVER_PANORAMA_ENABLED
      ? null
      : '네이버 거리뷰가 설정되지 않아(NAVER_MAPS_CLIENT_ID) 시뮬레이션 배경을 표시합니다',
  );
  const {data: buildings} = useBuildings();
  const [maxDistance, setMaxDistance] = useState<number>(DEFAULT_MAX_DISTANCE);
  const [fov, setFov] = useState(PANORAMA_DEFAULT_FOV);
  // 시야각 수동 보정(도) — 거리뷰 페이지의 라벨과 앱의 계산(보이는 건물 수·시야 밖 목적지)에 함께 적용한다
  const [fovAdjust, setFovAdjust] = useState(0);
  // 거리뷰에서 화살표로 이동한 현재 위치. 없으면 고른 위치(site). 거리·방향 계산은 항상 이 위치 기준이다.
  const [posNonce, setPosNonce] = useState(0);
  const [viewerPos, setViewerPos] = useState<{latitude: number; longitude: number} | null>(null);
  const here = viewerPos ?? site;
  // 건물 목록은 이미 메모리에 있으므로 서버를 다시 부르지 않고 현재 위치 기준 거리를 즉시 다시 계산한다
  const exploreTop = useExploreTop();
  const {tabBottom, aboveTabBar} = useFloatingInsets();
  const setRouteTargetId = useAppStore(s => s.setRouteTargetId);
  const controlsHidden = useAppStore(s => s.arControlsHidden);
  const setControlsHidden = useAppStore(s => s.setArControlsHidden);
  // 라벨(시뮬레이션 배경·거리뷰 안)을 누르면 하단 시트가 그 건물 정보로 바뀐다(지도·AR 현장과 같은 규칙).
  // 주변 건물 시트는 감춰 두었다가(내리지 않음) 건물 시트가 닫히기 시작하면 펼쳐 둔 상태 그대로 바로 다시 보인다.
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [buildingClosing, setBuildingClosing] = useState(false);
  const openBuilding = useCallback((id: number) => {
    setBuildingClosing(false);
    setSelectedId(id);
  }, []);
  const closeBuilding = useCallback(() => {
    setBuildingClosing(false);
    setSelectedId(null);
  }, []);
  const onBuildingClosing = useCallback(() => setBuildingClosing(true), []);
  const openSelectedDetail = useCallback(() => {
    if (selectedId !== null) {
      navigation.navigate('BuildingDetail', {buildingId: selectedId});
    }
  }, [navigation, selectedId]);
  const routeToSelected = useCallback(() => {
    if (selectedId !== null) {
      setSelectedId(null);
      setRouteTargetId(selectedId);
    }
  }, [selectedId, setRouteTargetId]);
  const siteRequest = useAppStore(s => s.virtualSiteRequest);
  // 길안내(가상으로 미리 걷기): 거리뷰 위치가 현재 위치, 거리뷰 시점이 방위
  const guideInfo = useRouteGuide(here, azimuth);
  const routing = guideInfo.targetId !== null;
  const destination = useMemo(() => (buildings ?? []).find(b => b.id === guideInfo.targetId) ?? null, [buildings, guideInfo.targetId]);
  const selected = useMemo(() => (buildings ?? []).find(b => b.id === selectedId) ?? null, [buildings, selectedId]);
  // 강조(핀)할 건물: 길안내 중이면 목적지, 아니면 시트에 띄운 건물
  const pinnedId = guideInfo.targetId ?? selectedId;
  const pinned = destination ?? selected;
  const nearby = useMemo(() => {
    const list = nearbyFromBuildings(buildings, here, maxDistance + HYST_METERS);
    // 목적지(또는 고른 건물)는 거리 상한 밖이어도 넣는다(시야 안이면 라벨, 밖이면 가장자리 안내)
    if (pinned && !list.some(b => b.id === pinned.id)) {
      list.push({
        id: pinned.id,
        name: pinned.name,
        latitude: pinned.latitude,
        longitude: pinned.longitude,
        college: pinned.college,
        distanceMeters: haversineMeters(here.latitude, here.longitude, pinned.latitude, pinned.longitude),
      });
    }
    return list;
  }, [buildings, here, maxDistance, pinned]);
  const isLoading = buildings === undefined;
  const {data: containing} = useContainingBuilding(here.latitude, here.longitude);
  const inside = containingLabel(containing);
  const win = Dimensions.get('window');
  const [viewport, setViewport] = useState({width: win.width, height: win.height * 0.65});
  const prevVisible = useRef<ReadonlySet<number>>(new Set());

  // 시뮬레이션 배경: 좌우 드래그로 방위각 회전
  const last = useRef(0);
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        // 라벨 위에서 시작한 터치는 라벨(누르기)이 먼저 받는다. 손가락이 6px 넘게 움직이면 드래그 회전으로 가져온다.
        onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 6,
        onPanResponderGrant: (_e, g) => {
          last.current = g.dx;
        },
        onPanResponderMove: (_e, g) => {
          const delta = g.dx - last.current;
          last.current = g.dx;
          setAzimuth(a => wrap360(a - delta * DEG_PER_PX));
        },
      }),
    [],
  );

  // 위치를 고르면 거리뷰는 가장 가까운 촬영 지점으로 이동한다. 그 지점을 알기 전까지는 지금 위치를 유지하고
  // (건물 안 좌표로 라벨·미니맵을 먼저 옮기면 두 번 움직여 보인다), 도착하면 고른 건물 쪽을 바라본다.
  const pendingTarget = useRef<{latitude: number; longitude: number; face: boolean} | null>(null);
  const arrivalTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewerRef = useRef(viewerPos);
  viewerRef.current = viewerPos;
  const finishArrival = useCallback((at: {latitude: number; longitude: number}) => {
    const target = pendingTarget.current;
    if (!target) {
      return;
    }
    pendingTarget.current = null;
    if (arrivalTimer.current) {
      clearTimeout(arrivalTimer.current);
    }
    const gap = haversineMeters(at.latitude, at.longitude, target.latitude, target.longitude);
    if (gap > FAR_ARRIVAL_METERS) {
      setPanoNote(`고른 곳 가까이에는 거리뷰가 없어 약 ${Math.round(gap)}m 떨어진 지점에서 보여 드려요`);
    }
    if (target.face && gap > FACE_MIN_METERS) {
      const bearing = wrap360(bearingDegrees(at.latitude, at.longitude, target.latitude, target.longitude));
      setAzimuth(bearing);
      setTurnTo({azimuth: bearing, nonce: Date.now()});
    }
  }, []);
  const onPanoPosition = useCallback(
    (latitude: number, longitude: number) => {
      setViewerPos({latitude, longitude});
      if (!pendingTarget.current) {
        setPanoNote(null); // 거리뷰 안에서 이동하면 도착 안내는 지운다
      }
      finishArrival({latitude, longitude});
    },
    [finishArrival],
  );
  useEffect(
    () => () => {
      if (arrivalTimer.current) {
        clearTimeout(arrivalTimer.current);
      }
    },
    [],
  );

  const onUnavailable = useCallback((reason: 'authFailed' | 'noCoverage' | 'error', detail?: string) => {
    pendingTarget.current = null;
    setViewerPos(null); // 거리뷰가 없으면 고른 좌표를 그대로 기준으로 삼는다
    setPano('off');
    setPanoNote(
      reason === 'noCoverage'
        ? `이 위치에는 거리뷰가 없어 시뮬레이션 배경을 표시합니다${__DEV__ && detail ? ` (status: ${detail})` : ''}`
        : reason === 'authFailed'
        ? '네이버 지도 인증에 실패해 시뮬레이션 배경을 표시합니다'
        : `거리뷰를 불러오지 못해 시뮬레이션 배경을 표시합니다${__DEV__ && detail ? ` (${detail})` : ''}`,
    );
  }, []);

  const onSelect = (s: typeof CAMPUS_CENTER) => {
    setSite(s);
    setPosNonce(n => n + 1); // 같은 위치를 다시 골라도 거리뷰를 그 위치로 되돌린다
    if (arrivalTimer.current) {
      clearTimeout(arrivalTimer.current);
    }
    pendingTarget.current = NAVER_PANORAMA_ENABLED
      ? {latitude: s.latitude, longitude: s.longitude, face: s.name !== CAMPUS_CENTER.name}
      : null;
    if (pano === 'on') {
      setViewerPos(prev => prev ?? {latitude: site.latitude, longitude: site.longitude});
      arrivalTimer.current = setTimeout(() => {
        if (viewerRef.current) {
          finishArrival(viewerRef.current);
        }
      }, ARRIVAL_TIMEOUT_MS);
    } else {
      setViewerPos(null); // 거리뷰를 새로 띄우면 고른 좌표에서 시작한다
    }
    // 위치를 바꾸면 거리뷰를 다시 시도한다(이전 위치의 커버리지 없음이 영구적이지 않도록)
    if (NAVER_PANORAMA_ENABLED) {
      setPano('on');
      setPanoNote(null);
    }
  };

  // 건물 상세의 'AR로 보기' 요청이 오면 그 건물 위치로 옮긴다
  const handledRequest = useRef<number | null>(null);
  useEffect(() => {
    if (siteRequest && handledRequest.current !== siteRequest.nonce) {
      handledRequest.current = siteRequest.nonce;
      onSelect({name: siteRequest.name, latitude: siteRequest.latitude, longitude: siteRequest.longitude});
    }
    // onSelect 는 매 렌더 새로 만들어지지만 요청(nonce)마다 한 번만 실행하면 된다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteRequest]);

  // 가로 시야각: 거리뷰는 시점 메시지의 fov(핀치 줌 반영)를 화면 긴 변 기준으로 보고 가로로 환산한다(lib/fov.ts).
  // 시뮬레이션 배경은 실제 렌더러가 없으므로 기본값을 가로 시야각으로 그대로 쓴다. 둘 다 수동 보정을 더한다.
  const fovDeg = applyFovAdjust(
    pano === 'on' ? panoramaHorizontalFov(fov, viewport) : PANORAMA_DEFAULT_FOV,
    fovAdjust,
  );
  // 라벨이 놓일 세로 구간: 위는 모드 세그먼트·알약(길안내 중에는 안내 카드), 아래는 하단 시트(접으면 머리줄만)
  const band = useMemo(
    () =>
      routing
        ? {top: exploreTop + 120, bottom: viewport.height - tabBottom - HUD_SHEET_HEIGHT - 150}
        : {top: exploreTop + 64, bottom: viewport.height - aboveTabBar - sheetHeight - 8},
    [routing, exploreTop, viewport.height, tabBottom, aboveTabBar, sheetHeight],
  );
  const overlay = useMemo(
    () =>
      computeOverlays({
        position: here,
        nearby,
        azimuth,
        fovDeg,
        maxDistance,
        maxCount: MAX_LABELS,
        viewport,
        // 위: 모드 세그먼트·알약(길안내 중에는 안내 카드), 아래: 하단 시트를 피한다
        band,
        prevVisibleIds: prevVisible.current,
        pinnedId,
      }),
    [here, nearby, azimuth, fovDeg, maxDistance, viewport, band, pinnedId],
  );
  useEffect(() => {
    prevVisible.current = overlay.visibleIds;
  }, [overlay]);
  // 거리뷰가 켜져 있으면 라벨은 거리뷰 페이지가 그린다. 앱은 반경 안 후보 전체(방위·거리·색)와 놓일 세로 구간만 보낸다 —
  // 어떤 건물이 보일지·위치·겹침은 페이지가 시점이 바뀌는 매 프레임 정한다(방위가 바뀌어도 여기서는 다시 보내지 않는다).
  const panoLabels = useMemo<PanoLabelSet>(
    () => ({
      band,
      maxCount: MAX_LABELS,
      // 상한 판정은 페이지가 한다(보이던 건물은 +HYST_METERS 까지 유지) — 후보는 그 여유까지 보낸다
      maxDist: maxDistance,
      items: nearby
        .filter(b => b.distanceMeters <= maxDistance + HYST_METERS || b.id === pinnedId)
        .map(b => {
          const t = Math.min(1, b.distanceMeters / Math.max(1, maxDistance));
          return {
            id: b.id,
            bearing: bearingDegrees(here.latitude, here.longitude, b.latitude, b.longitude),
            name: b.name,
            dist: `${Math.round(b.distanceMeters)}m`,
            distM: b.distanceMeters,
            t,
            bg: distanceBackground(t),
            scale: 1 - (1 - MIN_SCALE) * t,
            z: Math.round(1000 - b.distanceMeters),
            pinned: b.id === pinnedId,
          };
        }),
      fov: {longEdge: PANORAMA_FOV_LONG_EDGE_BASIS, adjust: fovAdjust},
    }),
    [band, nearby, maxDistance, here, pinnedId, fovAdjust],
  );
  const markers = overlay.markers;

  const cards = useMemo(() => buildNearbyCards(nearby ?? [], buildings ?? []), [nearby, buildings]);

  // 카드를 누르면 그 건물 쪽으로 시점을 돌린다(위치는 그대로)
  const onCard = (c: NearbyCard) => {
    const bearing = bearingDegrees(here.latitude, here.longitude, c.latitude, c.longitude);
    setAzimuth(wrap360(bearing));
    if (pano === 'on') {
      setTurnTo({azimuth: bearing, nonce: Date.now()});
    }
  };

  const sites = useMemo(
    () => [
      CAMPUS_CENTER,
      ...(buildings ?? []).map(b => ({
        name: b.name,
        latitude: b.latitude,
        longitude: b.longitude,
      })),
    ],
    [buildings],
  );

  const toggleSheet = useCallback(() => sheet.current?.toggle(), []);
  const toggleSites = useCallback(() => {
    setShowSites(v => !v);
    sheet.current?.expand();
  }, []);
  const sheetHeader = useMemo(
    () => (
      <View>
        <TouchableOpacity
          onPress={toggleSheet}
          accessibilityRole="button"
          accessibilityLabel={sheetOpen ? '주변 건물 시트 접기' : '주변 건물 시트 펼치기'}
          accessibilityHint="위아래로 밀어서 펼치거나 접을 수 있습니다"
          hitSlop={{top: 8, bottom: 8, left: 60, right: 60}}>
          <View style={styles.handleHit}>
            <View style={styles.handle} />
          </View>
        </TouchableOpacity>
        <View style={styles.sheetHead}>
          <AppText weight="extrabold" size={17}>
            {showSites ? '가상 위치 선택' : `내 주변 건물 (${cards.length})`}
          </AppText>
          <TouchableOpacity onPress={toggleSites} accessibilityRole="button">
            <View style={styles.sheetAction}>
              {showSites ? null : <PinIcon color={colors.primary} />}
              <AppText weight="bold" size={14} color={colors.primary}>
                {showSites ? '건물 목록' : '위치 변경'}
              </AppText>
            </View>
          </TouchableOpacity>
        </View>
      </View>
    ),
    [toggleSheet, toggleSites, sheetOpen, showSites, cards.length],
  );

  return (
    <View style={styles.container}>
      <View
        style={styles.stage}
        onLayout={e => setViewport({width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height})}
        {...(pano === 'off' ? responder.panHandlers : {})}>
        {pano === 'on' ? (
          <PanoramaView
            latitude={site.latitude}
            longitude={site.longitude}
            nonce={posNonce}
            onAzimuth={setAzimuth}
            labels={panoLabels}
            onFov={setFov}
            onPosition={onPanoPosition}
            onLabelPress={openBuilding}
            turnTo={turnTo}
            onUnavailable={onUnavailable}
          />
        ) : (
          <View style={styles.sim} pointerEvents="none">
            <View style={styles.sky} />
            <View style={styles.ground} />
          </View>
        )}
        <ArOverlay
          markers={pano === 'on' ? [] : markers}
          pinnedEdge={overlay.pinnedEdge}
          pinnedId={pinnedId}
          loading={isLoading}
          variant="card"
          onPress={openBuilding}
        />

        {routing && guideInfo.route && pano === 'off' ? (
          // 시뮬레이션 배경에서는 길 모양을 바닥에 그린다(거리뷰 위 그리기는 거리뷰 페이지 작업이 필요해 아직 없다)
          <RoutePathLine points={guideInfo.route.points} here={here} azimuth={azimuth} fovDeg={fovDeg} viewport={viewport} />
        ) : null}
        {routing ? (
          <RouteHud
            destinationName={destination?.name ?? '목적지'}
            route={guideInfo.route}
            state={guideInfo.state}
            here={here}
            error={guideInfo.error}
            top={exploreTop}
            bottom={tabBottom}
            onRetry={guideInfo.retry}
            onEnd={() => setRouteTargetId(null)}
          />
        ) : (
          <>
            {/* 상단: 방위·보이는 건물 수 + 현재 가상 위치. 화면 도구를 숨겨도 거리뷰 안내(panoNote)는 남긴다 */}
            <View style={[styles.topBox, {top: exploreTop}]} pointerEvents="none">
              {controlsHidden ? null : (
                <>
                  <Glass radius={radius.pill} style={styles.pill}>
                    <CompassIcon size={18} color={colors.primary} />
                    <AppText weight="bold" size={14} numberOfLines={1}>
                      방위 {azimuth.toFixed(0)}° · 보이는 건물 {markers.length}개
                    </AppText>
                  </Glass>
                  <AppText weight="semibold" size={12} color="#fff" style={styles.shadowText}>
                    {site.name}{inside ? ` (${inside})` : ''}{pano === 'off' ? ' · 좌우로 드래그' : ''}
                  </AppText>
                </>
              )}
              {panoNote ? (
                <AppText weight="semibold" size={12} color="#FFE2A8" style={[styles.shadowText, styles.note]}>
                  {panoNote}
                </AppText>
              ) : null}
            </View>
            {/* 화면 도구 숨기기: 숨기면 이 버튼과 건물 라벨(·하단 시트)만 남는다 */}
            <ArControlsToggle hidden={controlsHidden} onChange={setControlsHidden} top={exploreTop + 64} />
            {controlsHidden ? null : (
              <>
                <DistanceChips value={maxDistance} onChange={setMaxDistance} top={exploreTop + 64 + AR_CONTROLS_TOGGLE_SIZE + 8} />
                {AR_FOV_CONTROL_ENABLED ? (
                  <FovControl
                    fovDeg={fovDeg}
                    adjust={fovAdjust}
                    onChange={setFovAdjust}
                    top={exploreTop + 64 + AR_CONTROLS_TOGGLE_SIZE + 8 + DISTANCE_CHIPS_HEIGHT + 8}
                  />
                ) : null}
                {NAVER_NATIVE_MAP_ENABLED ? (
                  <VirtualMiniMap buildings={buildings ?? []} site={{name: site.name, ...here}} onSelect={onSelect} top={exploreTop + 64} heading={azimuth} />
                ) : null}
              </>
            )}
          </>
        )}
      </View>
      {/* 하단 시트: 내 주변 건물(카드를 누르면 그 방향으로 시점 회전) / 위치 변경.
          거리뷰·드래그 회전 영역 밖(형제)에 두어 시트를 미는 동안 배경이 따라 돌지 않게 한다. */}
      {routing ? null : (
        <CampusSheet
          ref={sheet}
          top={exploreTop}
          bottom={aboveTabBar}
          header={sheetHeader}
          expanded={SHEET_LIST_HEIGHT}
          initialIndex={1}
          onIndexChange={onSheetIndex}
          hidden={selected !== null && !buildingClosing}>
          {showSites ? (
            <FlatList
              horizontal
              data={sites}
              keyExtractor={(x, i) => `${x.name}-${i}`}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.listPad}
              renderItem={({item}) => <Chip touchable={TouchableOpacity} label={item.name} selected={item.name === site.name} onPress={() => onSelect(item)} />}
            />
          ) : (
            <FlatList
              horizontal
              data={cards}
              keyExtractor={c => String(c.id)}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.listPad}
              ListEmptyComponent={
                <AppText color={colors.textSub} style={styles.empty}>
                  {isLoading ? '주변 건물을 찾는 중…' : '주변 건물이 없습니다.'}
                </AppText>
              }
              renderItem={({item}) => (
                <TouchableOpacity onPress={() => onCard(item)} accessibilityRole="button" accessibilityLabel={`${item.name} 방향으로 돌리기`}>
                  <View style={styles.card}>
                    <View>
                      <BuildingPhoto url={item.imageUrl} size="thumb" style={styles.thumb} />
                      <View style={styles.kind}>
                        <KindIcon kind={buildingKind(item.name, item.college)} size={14} />
                      </View>
                    </View>
                    <View style={styles.cardRow}>
                      <AppText weight="extrabold" size={14} numberOfLines={1} style={styles.shrink}>
                        {item.name}
                      </AppText>
                      <AppText weight="bold" size={12} color={colors.primary}>
                        {formatDistance(item.distanceMeters)}
                      </AppText>
                    </View>
                  </View>
                </TouchableOpacity>
              )}
            />
          )}
        </CampusSheet>
      )}
      {selected && !routing ? (
        <BuildingSheet
          key={selected.id}
          building={selected}
          top={exploreTop}
          bottom={aboveTabBar}
          onClose={closeBuilding}
          onClosing={onBuildingClosing}
          onRoute={routeToSelected}
          onOpenDetail={openSelectedDetail}
          secondary="detail"
          backLabel={`내 주변 건물 (${cards.length})`}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#000'},
  stage: {flex: 1, overflow: 'hidden'},
  sim: StyleSheet.absoluteFill,
  sky: {flex: 1, backgroundColor: '#9CC8F0'},
  ground: {flex: 1, backgroundColor: '#9DBFA0'},
  topBox: {position: 'absolute', left: 16, right: 16, alignItems: 'center', gap: 4},
  pill: {height: 44, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8},
  shadowText: {textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3},
  note: {marginTop: 2},
  handleHit: {alignItems: 'center', paddingTop: 12, paddingBottom: 4},
  handle: {width: 36, height: 5, borderRadius: 3, backgroundColor: 'rgba(17,24,39,0.18)'},
  sheetHead: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: 16, paddingRight: 8},
  sheetAction: {height: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 4},
  listPad: {gap: 8, paddingHorizontal: 16},
  empty: {paddingVertical: 24},
  // 그림자 대신 테두리(시트가 움직이는 동안 카드마다 그림자를 다시 그리지 않게)
  card: {width: 132, padding: 6, gap: 6, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: '#cfd6de'},
  thumb: {width: '100%', height: 64, borderRadius: radius.thumb},
  kind: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: 'rgba(11,40,90,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4, paddingBottom: 4, gap: 4},
  shrink: {flexShrink: 1},
});
