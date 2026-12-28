import React, {useEffect, useMemo, useRef} from 'react';
import {StyleSheet} from 'react-native';
import {WebView, WebViewMessageEvent} from 'react-native-webview';
import {NAVER_CLIENT_ID, NAVER_WEB_URL} from '../config/naver';
import {
  buildOriginWhitelist,
  buildPanoramaHtml,
  buildSetAzimuthScript,
  buildSetLabelsScript,
  type PanoLabelSet,
  buildSetPositionScript,
  isPanoramaAvailable,
  panToAzimuth,
  parsePanoramaMessage,
  shouldAllowNavigation,
} from '../lib/panorama';

interface Props {
  latitude: number;
  longitude: number;
  /** 시점이 바뀔 때 방위각(0~360) */
  onAzimuth: (azimuth: number) => void;
  /** 페이지 안에 그릴 건물 라벨(위치는 페이지가 시점 변화마다 계산) */
  labels?: PanoLabelSet;
  /** 같은 좌표를 다시 골라도 거리뷰를 그 위치로 되돌리고 싶을 때 값을 바꾼다 */
  nonce?: number;
  /** 거리뷰에서 이동해 파노라마 위치가 바뀔 때(화살표 이동) — 거리 계산의 기준 위치 */
  onPosition?: (lat: number, lon: number) => void;
  /** 거리뷰 안 라벨을 눌렀을 때(건물 id) */
  onLabelPress?: (buildingId: number) => void;
  /** 거리뷰 시야각(fov, 도) — 핀치 줌으로도 바뀐다 */
  onFov?: (fov: number) => void;
  /** 값이 바뀔 때마다 시점을 그 방위각으로 돌린다(건물 카드 탭) */
  turnTo?: {azimuth: number; nonce: number} | null;
  /** 거리뷰를 쓸 수 없을 때(키 오류·커버리지 없음·로딩 실패) */
  onUnavailable: (reason: 'authFailed' | 'noCoverage' | 'error', detail?: string) => void;
}

/** 방위·시야각 React 상태 갱신 간격(ms). 라벨의 실시간 이동은 거리뷰 페이지가 직접 한다. */
const STATE_MS = 120;

/** 네이버 거리뷰(WebView). 키가 없으면 렌더하지 않는다(호출 측에서 NAVER_PANORAMA_ENABLED 확인). */
export function PanoramaView({latitude, longitude, nonce, onAzimuth, labels, onFov, onPosition, onLabelPress, turnTo, onUnavailable}: Props) {
  const ref = useRef<React.ComponentRef<typeof WebView>>(null);
  // 초기 위치로만 HTML 을 만든다. 이후 위치 변경은 스크립트로 전달해 WebView 를 다시 로드하지 않는다.
  const initial = useRef({latitude, longitude});
  const html = useMemo(
    () =>
      NAVER_CLIENT_ID
        ? buildPanoramaHtml(NAVER_CLIENT_ID, initial.current.latitude, initial.current.longitude)
        : null,
    [],
  );

  /** 거리뷰가 한 번이라도 정상 표시됐는가 */
  const shown = useRef(false);
  // 방위·시야각 상태 갱신은 STATE_MS 에 한 번만(마지막 값은 반드시 반영)
  const pending = useRef<{az: number; fov: number} | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastFlush = useRef(0);
  const flush = useRef(() => {});
  flush.current = () => {
    timer.current = null;
    lastFlush.current = Date.now();
    if (pending.current) {
      onAzimuth(pending.current.az);
      onFov?.(pending.current.fov);
      pending.current = null;
    }
  };
  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current);
    }
  }, []);

  // 페이지가 준비되기 전에 바뀐 위치는 사라지므로(예: 상세 화면의 'AR로 보기'), ready 때 마지막 위치를 다시 보낸다
  const latestPosition = useRef({latitude, longitude});
  useEffect(() => {
    latestPosition.current = {latitude, longitude};
    ref.current?.injectJavaScript(buildSetPositionScript(latitude, longitude));
  }, [latitude, longitude, nonce]);

  // 라벨: 바뀔 때마다 보내고, 페이지가 준비되면(ready) 마지막 목록을 다시 보낸다
  const latestLabels = useRef<PanoLabelSet>({band: {top: 0, bottom: 0}, maxCount: 0, items: []});
  useEffect(() => {
    if (labels) {
      latestLabels.current = labels;
    }
    ref.current?.injectJavaScript(buildSetLabelsScript(latestLabels.current));
  }, [labels]);

  useEffect(() => {
    if (turnTo) {
      ref.current?.injectJavaScript(buildSetAzimuthScript(turnTo.azimuth));
    }
  }, [turnTo]);

  useEffect(() => {
    if (!html) {
      onUnavailable('error');
    }
  }, [html, onUnavailable]);

  if (!html) {
    return null;
  }

  const onMessage = (e: WebViewMessageEvent) => {
    const m = parsePanoramaMessage(e.nativeEvent.data);
    if (!m) {
      return;
    }
    if (m.type === 'ready') {
      const p = latestPosition.current;
      if (p.latitude !== initial.current.latitude || p.longitude !== initial.current.longitude) {
        ref.current?.injectJavaScript(buildSetPositionScript(p.latitude, p.longitude));
      }
      ref.current?.injectJavaScript(buildSetLabelsScript(latestLabels.current));
    } else if (m.type === 'pov') {
      const az = panToAzimuth(m.pan);
      pending.current = {az, fov: m.fov};
      if (timer.current === null) {
        const wait = STATE_MS - (Date.now() - lastFlush.current);
        timer.current = setTimeout(() => flush.current(), Math.max(0, wait));
      }
    } else if (m.type === 'position') {
      onPosition?.(m.lat, m.lon);
    } else if (m.type === 'label') {
      onLabelPress?.(m.id);
    } else if (m.type === 'status' && isPanoramaAvailable(m.status)) {
      shown.current = true;
    } else if (m.type === 'status') {
      // 이미 거리뷰가 보이는 중의 이동 실패(그 방향에 촬영 지점 없음)는 지금 화면을 유지한다
      if (shown.current) {
        return;
      }
      if (__DEV__) {
        console.warn('[panorama] status', m.status);
      }
      onUnavailable('noCoverage', m.status);
    } else if (m.type === 'authFailed') {
      onUnavailable('authFailed');
    } else if (m.type === 'error') {
      if (__DEV__) {
        console.warn('[panorama] error', m.detail);
      }
      onUnavailable('error', m.detail);
    }
  };

  return (
    <WebView
      ref={ref}
      style={StyleSheet.absoluteFill}
      originWhitelist={buildOriginWhitelist(NAVER_WEB_URL)}
      onShouldStartLoadWithRequest={req => shouldAllowNavigation(req.url, NAVER_WEB_URL)}
      source={{html, baseUrl: NAVER_WEB_URL}}
      onMessage={onMessage}
      onError={e => onUnavailable('error', `webview: ${e.nativeEvent.description ?? 'load error'}`)}
      javaScriptEnabled
      domStorageEnabled
      setSupportMultipleWindows={false}
    />
  );
}
