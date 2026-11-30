import React, {useState} from 'react';
import {ActivityIndicator, Text, TextInput, TouchableOpacity, View} from 'react-native';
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

  return (
    <View className="mt-6">
      <Text className="text-[18px] font-bold text-[#111]">로그인이 필요합니다</Text>
      <Text className="text-[13px] text-[#888] mt-1 mb-4">
        AI 검색은 로그인한 사용자만 이용할 수 있습니다.
      </Text>
      <TextInput
        className="border border-[#ccc] rounded-lg px-3 py-3 text-[15px] mb-2.5"
        placeholder="아이디"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
        returnKeyType="next"
      />
      <TextInput
        className="border border-[#ccc] rounded-lg px-3 py-3 text-[15px] mb-2.5"
        placeholder="비밀번호"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {error ? <Text className="text-[#c00] mb-2.5">{error}</Text> : null}
      <TouchableOpacity
        className="bg-[#0066cc] py-3 rounded-lg items-center"
        onPress={submit}
        disabled={busy}
        accessibilityRole="button">
        {busy ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Text className="text-white font-semibold text-[16px]">로그인</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}
