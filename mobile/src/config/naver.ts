import {NAVER_MAPS_CLIENT_ID, NAVER_MAPS_WEB_URL} from '@env';
import {isValidClientId} from '../lib/panorama';

/**
 * 네이버 지도(거리뷰) 설정. 값은 mobile/.env 에서 주입한다(커밋 금지):
 *   NAVER_MAPS_CLIENT_ID  — 네이버 클라우드 플랫폼 Maps 애플리케이션의 Client ID
 *   NAVER_MAPS_WEB_URL    — 해당 애플리케이션에 등록한 "Web 서비스 URL"(WebView baseUrl 로 사용)
 * 키가 없거나 형식이 틀리면 거리뷰 기능은 꺼지고 시뮬레이션 배경을 쓴다.
 */
export const NAVER_CLIENT_ID: string | null = isValidClientId(NAVER_MAPS_CLIENT_ID)
  ? NAVER_MAPS_CLIENT_ID
  : null;

// https 주소 또는 개발용 localhost(http)만 허용한다. 임의의 http 주소는 거부한다.
const WEB_URL_PATTERN = /^(https:\/\/[^\s]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/[^\s]*)?)$/;

export const NAVER_WEB_URL: string | undefined =
  NAVER_MAPS_WEB_URL && WEB_URL_PATTERN.test(NAVER_MAPS_WEB_URL) ? NAVER_MAPS_WEB_URL : undefined;

export const NAVER_PANORAMA_ENABLED: boolean = NAVER_CLIENT_ID !== null;

/**
 * 네이티브 네이버 지도(SDK) 사용 여부. 같은 Client ID 가 있을 때만 켠다.
 * 네이티브 SDK 는 키를 JS 가 아니라 **빌드 설정**에서 읽는다(Android: android/keys.properties 의
 * NAVER_MAPS_CLIENT_ID → 매니페스트, iOS: ios/Secrets.xcconfig → Info.plist). JS 쪽 값만 있고
 * 네이티브 쪽이 비어 있으면 SDK 인증이 실패하고, 그 경우 앱이 Apple/Google 지도로 자동 전환한다.
 */
export const NAVER_NATIVE_MAP_ENABLED: boolean = NAVER_CLIENT_ID !== null;
