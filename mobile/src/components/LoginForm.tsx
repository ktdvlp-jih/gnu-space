import React, {useState} from 'react';
import {ActivityIndicator, TextInput, View} from 'react-native';
import {colors, fonts, radius} from '../theme/tokens';
import {AppText} from '../ui/AppText';
import {PillButton} from '../ui/PillButton';
import {signIn} from '../auth/session';

/** AI 기능 이용을 위한 로그인 폼. 비밀번호는 저장하지 않고 화면 상태로만 보관한다. */
export function LoginForm() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy || !username.trim() || !password) {
      return;
    }
    setBusy(true);
    setError(null);
    const result = await signIn(username, password);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      setPassword('');
    }
  };

  const input = {
    height: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    paddingHorizontal: 18,
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.text,
  } as const;

  return (
    <View style={{gap: 10}}>
      <AppText weight="extrabold" size={18}>
        로그인이 필요합니다
      </AppText>
      <AppText size={13} color={colors.textSub} style={{marginBottom: 6}}>
        AI 검색은 로그인한 사용자만 이용할 수 있습니다.
      </AppText>
      <TextInput
        style={input}
        placeholder="아이디"
        placeholderTextColor={colors.textSub}
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
        returnKeyType="next"
        accessibilityLabel="아이디"
      />
      <TextInput
        style={input}
        placeholder="비밀번호"
        placeholderTextColor={colors.textSub}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
        accessibilityLabel="비밀번호"
      />
      {error ? (
        <AppText size={13} color={colors.danger}>
          {error}
        </AppText>
      ) : null}
      {busy ? (
        <View style={{height: 52, alignItems: 'center', justifyContent: 'center'}}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <PillButton label="로그인" height={52} size={16} onPress={submit} />
      )}
    </View>
  );
}
