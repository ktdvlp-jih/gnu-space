import React, {useEffect, useMemo, useRef} from 'react';
import {StyleSheet} from 'react-native';
import {WebView, WebViewMessageEvent} from 'react-native-webview';
import {NAVER_CLIENT_ID, NAVER_WEB_URL} from '../config/naver';
import {
  buildPanoramaHtml,
  buildSetPositionScript,
  isPanoramaAvailable,
  panToAzimuth,
  parsePanoramaMessage,
} from '../lib/panorama';

interface Props {
  latitude: number;
  longitude: number;
  /** 시점이 바뀔 때 방위각(0~360) */
  onAzimuth: (azimuth: number) => void;
  /** 거리뷰를 쓸 수 없을 때(키 오류·커버리지 없음·로딩 실패) */
  onUnavailable: (reason: 'authFailed' | 'noCoverage' | 'error') => void;
}

/** 네이버 거리뷰(WebView). 키가 없으면 렌더하지 않는다(호출 측에서 NAVER_PANORAMA_ENABLED 확인). */
export function PanoramaView({latitude, longitude, onAzimuth, onUnavailable}: Props) {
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

  useEffect(() => {
    ref.current?.injectJavaScript(buildSetPositionScript(latitude, longitude));
  }, [latitude, longitude]);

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
    if (m.type === 'pov') {
      onAzimuth(panToAzimuth(m.pan));
    } else if (m.type === 'status' && !isPanoramaAvailable(m.status)) {
      onUnavailable('noCoverage');
    } else if (m.type === 'authFailed') {
      onUnavailable('authFailed');
    } else if (m.type === 'error') {
      onUnavailable('error');
    }
  };

  return (
    <WebView
      ref={ref}
      style={StyleSheet.absoluteFill}
      originWhitelist={['https://*']}
      source={{html, baseUrl: NAVER_WEB_URL}}
      onMessage={onMessage}
      onError={() => onUnavailable('error')}
      javaScriptEnabled
      domStorageEnabled
      setSupportMultipleWindows={false}
    />
  );
}
