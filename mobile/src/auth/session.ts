import {isAxiosError} from 'axios';
import {login} from '../api/buildings';
import {setAuthToken} from '../api/client';
import {useAppStore} from '../store/useAppStore';
import {isTokenExpired} from './jwt';
import {clearToken, loadToken, saveToken} from './tokenStore';

/**
 * 로그인/로그아웃/복원. 토큰은 메모리(Axios·스토어)와 보안 저장소(Keychain/Keystore)에 둔다.
 * 앱을 다시 켜면 restoreSession() 이 만료되지 않은 토큰을 복원한다. 평문 AsyncStorage 에는 두지 않는다.
 */
export type SignInResult = {ok: true} | {ok: false; message: string};

export async function signIn(username: string, password: string): Promise<SignInResult> {
  try {
    const token = await login(username.trim(), password);
    setAuthToken(token);
    useAppStore.getState().setAuthToken(token);
    await saveToken(token);
    return {ok: true};
  } catch (e) {
    if (isAxiosError(e)) {
      if (e.response?.status === 401) {
        return {ok: false, message: '아이디 또는 비밀번호가 올바르지 않습니다.'};
      }
      if (e.response?.status === 429) {
        return {ok: false, message: '로그인 시도가 너무 많습니다. 잠시 후 다시 시도하세요.'};
      }
      if (!e.response) {
        return {ok: false, message: '서버에 연결할 수 없습니다.'};
      }
    }
    return {ok: false, message: '로그인에 실패했습니다.'};
  }
}

export function signOut(): void {
  setAuthToken(null);
  useAppStore.getState().setAuthToken(null);
  // 저장소 삭제는 기다리지 않는다(화면은 즉시 로그아웃 상태가 된다). 실패해도 다음 복원 시 만료·401 로 걸러진다.
  void clearToken();
}

/**
 * 앱 시작 시 저장된 토큰을 복원한다. 만료됐거나 읽을 수 없는 토큰은 버린다.
 * 서버가 이미 무효화한 토큰이면 첫 AI 호출이 401 이 되고, 그때 signOut 으로 정리된다.
 */
export async function restoreSession(): Promise<boolean> {
  if (useAppStore.getState().authToken) {
    return true; // 이미 로그인됨
  }
  const token = await loadToken();
  if (!token) {
    return false;
  }
  if (isTokenExpired(token)) {
    await clearToken();
    return false;
  }
  // 복원 도중 사용자가 방금 로그인했을 수 있다 — 더 최신인 메모리 토큰을 덮어쓰지 않는다.
  if (useAppStore.getState().authToken) {
    return true;
  }
  setAuthToken(token);
  useAppStore.getState().setAuthToken(token);
  return true;
}
