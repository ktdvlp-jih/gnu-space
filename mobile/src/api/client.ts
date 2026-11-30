import axios from 'axios';
import {Platform} from 'react-native';
import {API_BASE_URL as ENV_API} from '@env';

/** 시뮬/에뮬 기본값 — .env 가 있으면 우선 */
const defaultHost = Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';

export const API_BASE_URL =
  ENV_API && ENV_API.length > 0 ? ENV_API : `http://${defaultHost}:8080`;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {'Content-Type': 'application/json'},
});

let currentToken: string | null = null;

/** 스트림(XHR)처럼 Axios 를 거치지 않는 요청이 같은 토큰을 쓰도록 조회한다 */
export function getAuthToken(): string | null {
  return currentToken;
}

export function setAuthToken(token: string | null) {
  currentToken = token;
  if (token) {
    apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete apiClient.defaults.headers.common.Authorization;
  }
}
