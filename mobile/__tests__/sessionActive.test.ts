import {isSessionActive} from '../src/lib/sessionActive';

describe('isSessionActive', () => {
  it('포커스 + foreground 일 때만 true', () => {
    expect(isSessionActive(true, 'active')).toBe(true);
  });
  it.each(['background', 'inactive', 'unknown', 'extension'] as const)(
    '포커스여도 앱 상태가 %s 이면 false (전화·알림센터·백그라운드)',
    state => expect(isSessionActive(true, state)).toBe(false),
  );
  it('다른 탭(포커스 아님)이면 foreground 여도 false', () => {
    expect(isSessionActive(false, 'active')).toBe(false);
  });
});
