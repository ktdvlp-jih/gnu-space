import * as Keychain from 'react-native-keychain';

/**
 * 로그인 토큰의 영구 저장소 — iOS Keychain / Android Keystore(암호화).
 * 평문 AsyncStorage 에는 저장하지 않는다. 저장 항목은 토큰 하나뿐이고 비밀번호는 저장하지 않는다.
 *
 * - iOS: WHEN_UNLOCKED_THIS_DEVICE_ONLY — 잠금 해제 상태에서만 읽히고, 백업·iCloud 로 다른 기기에 옮겨지지 않는다.
 * - Android: 매니페스트가 allowBackup=false 라 백업으로 유출되지 않는다.
 */
const SERVICE = 'kr.gnuspace.auth';
const ACCOUNT = 'access-token';

export async function saveToken(token: string): Promise<void> {
  try {
    await Keychain.setGenericPassword(ACCOUNT, token, {
      service: SERVICE,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch {
    // 저장 실패(기기 보안 설정 등)는 로그인 자체를 막지 않는다 — 이번 실행에서는 메모리 토큰으로 동작한다.
  }
}

export async function loadToken(): Promise<string | null> {
  try {
    const found = await Keychain.getGenericPassword({service: SERVICE});
    return found ? found.password : null;
  } catch {
    return null;
  }
}

export async function clearToken(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({service: SERVICE});
  } catch {
    // 이미 없거나 접근 불가 — 무시
  }
}
