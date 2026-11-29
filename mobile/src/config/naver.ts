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

export const NAVER_WEB_URL: string | undefined =
  NAVER_MAPS_WEB_URL && /^https:\/\//.test(NAVER_MAPS_WEB_URL) ? NAVER_MAPS_WEB_URL : undefined;

export const NAVER_PANORAMA_ENABLED: boolean = NAVER_CLIENT_ID !== null;
