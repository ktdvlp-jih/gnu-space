import * as Keychain from 'react-native-keychain';
import {restoreSession, signIn, signOut} from '../src/auth/session';
import {clearToken, loadToken, saveToken} from '../src/auth/tokenStore';
import {getAuthToken} from '../src/api/client';
import {useAppStore} from '../src/store/useAppStore';

jest.mock('../src/api/buildings', () => ({login: jest.fn()}));
import {login} from '../src/api/buildings';

const axiosError = (status?: number) => {
  const e = new Error('x') as Error & {isAxiosError: boolean; response?: {status: number}};
  e.isAxiosError = true;
  if (status) {
    e.response = {status};
  }
  return e;
};

describe('로그인 세션', () => {
  beforeEach(async () => {
    signOut();
    await clearToken();
    (login as jest.Mock).mockReset();
  });

  it('성공하면 토큰을 클라이언트와 스토어에 둔다', async () => {
    (login as jest.Mock).mockResolvedValue('tok123');
    const r = await signIn(' mobile ', 'pw');
    expect(r).toEqual({ok: true});
    expect(login).toHaveBeenCalledWith('mobile', 'pw'); // 아이디는 trim
    expect(getAuthToken()).toBe('tok123');
    expect(useAppStore.getState().authToken).toBe('tok123');
  });

  it.each([
    [401, '아이디 또는 비밀번호'],
    [429, '너무 많습니다'],
    [undefined, '연결할 수 없습니다'],
    [500, '로그인에 실패'],
  ])('실패(%s)는 알맞은 메시지를 돌려주고 토큰을 남기지 않는다', async (status, text) => {
    (login as jest.Mock).mockRejectedValue(axiosError(status as number | undefined));
    const r = await signIn('a', 'b');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.message).toContain(text);
    expect(getAuthToken()).toBeNull();
    expect(useAppStore.getState().authToken).toBeNull();
  });

  it('로그아웃하면 토큰이 지워진다', async () => {
    (login as jest.Mock).mockResolvedValue('t');
    await signIn('a', 'b');
    signOut();
    expect(getAuthToken()).toBeNull();
    expect(useAppStore.getState().authToken).toBeNull();
  });
});

// 테스트(Node) 환경 전용 — 앱 코드에서는 쓰지 않는다
declare const Buffer: {from(s: string): {toString(enc: string): string}};
const b64url = (o: object) =>
  Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const tokenExpiringIn = (sec: number) =>
  `${b64url({alg: 'HS256'})}.${b64url({exp: Math.floor(Date.now() / 1000) + sec})}.sig`;

describe('토큰 영구 저장(보안 저장소)', () => {
  beforeEach(async () => {
    signOut();
    await clearToken();
    (login as jest.Mock).mockReset();
  });

  it('로그인하면 보안 저장소에 저장하고, iOS 는 이 기기 전용 접근 수준을 쓴다', async () => {
    const t = tokenExpiringIn(3600);
    (login as jest.Mock).mockResolvedValue(t);
    await signIn('a', 'b');
    expect(await loadToken()).toBe(t);
    expect(Keychain.setGenericPassword).toHaveBeenLastCalledWith(
      'access-token',
      t,
      expect.objectContaining({accessible: 'AccessibleWhenUnlockedThisDeviceOnly'}),
    );
  });

  it('앱을 다시 켠 것처럼(메모리 비움) 복원하면 로그인 상태가 된다', async () => {
    const t = tokenExpiringIn(3600);
    await saveToken(t);
    expect(getAuthToken()).toBeNull();
    expect(await restoreSession()).toBe(true);
    expect(getAuthToken()).toBe(t);
    expect(useAppStore.getState().authToken).toBe(t);
  });

  it('만료된 토큰은 복원하지 않고 저장소에서도 지운다', async () => {
    await saveToken(tokenExpiringIn(-10));
    expect(await restoreSession()).toBe(false);
    expect(getAuthToken()).toBeNull();
    expect(await loadToken()).toBeNull();
  });

  it('저장된 토큰이 없으면 로그아웃 상태 그대로', async () => {
    expect(await restoreSession()).toBe(false);
  });

  it('로그아웃하면 저장소에서도 지워진다(다시 켜도 복원되지 않음)', async () => {
    (login as jest.Mock).mockResolvedValue(tokenExpiringIn(3600));
    await signIn('a', 'b');
    signOut();
    await Promise.resolve(); // clearToken 은 기다리지 않으므로 마이크로태스크 한 번 양보
    await Promise.resolve();
    expect(await loadToken()).toBeNull();
    expect(await restoreSession()).toBe(false);
  });

  it('복원 중 이미 로그인된 상태면 더 최신인 메모리 토큰을 덮어쓰지 않는다', async () => {
    await saveToken(tokenExpiringIn(3600));
    useAppStore.getState().setAuthToken('fresh');
    expect(await restoreSession()).toBe(true);
    expect(useAppStore.getState().authToken).toBe('fresh');
  });

  it('저장소 오류가 나도 로그인은 성공한다(메모리 토큰으로 동작)', async () => {
    (login as jest.Mock).mockResolvedValue('tok');
    (Keychain.setGenericPassword as jest.Mock).mockRejectedValueOnce(new Error('keystore'));
    expect(await signIn('a', 'b')).toEqual({ok: true});
    expect(getAuthToken()).toBe('tok');
  });
});
