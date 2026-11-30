import {isAxiosError} from 'axios';
import {login} from '../api/buildings';
import {setAuthToken} from '../api/client';
import {useAppStore} from '../store/useAppStore';

/**
 * 로그인/로그아웃. 토큰은 메모리에만 둔다(앱을 다시 켜면 재로그인).
 * 영구 저장은 보안 저장소(Keychain/Keystore) 도입 후 별도로 한다 — 평문 AsyncStorage 에는 두지 않는다.
 */
export type SignInResult = {ok: true} | {ok: false; message: string};

export async function signIn(username: string, password: string): Promise<SignInResult> {
  try {
    const token = await login(username.trim(), password);
    setAuthToken(token);
    useAppStore.getState().setAuthToken(token);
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
}
