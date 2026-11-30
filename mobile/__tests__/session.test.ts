import {signIn, signOut} from '../src/auth/session';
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
  beforeEach(() => {
    signOut();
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
