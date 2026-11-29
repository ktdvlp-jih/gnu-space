import axios from 'axios';
import {Platform} from 'react-native';
import {
  API_BASE_URL as ENV_API,
  AI_BASE_URL as ENV_AI,
} from '@env';

/** 시뮬/에뮬 기본값 — .env 가 있으면 우선 */
const defaultHost = Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';

export const API_BASE_URL =
  ENV_API && ENV_API.length > 0 ? ENV_API : `http://${defaultHost}:8080`;

export const AI_BASE_URL =
  ENV_AI && ENV_AI.length > 0 ? ENV_AI : `http://${defaultHost}:8003`;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {'Content-Type': 'application/json'},
});

export function setAuthToken(token: string | null) {
  if (token) {
    apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete apiClient.defaults.headers.common.Authorization;
  }
}
