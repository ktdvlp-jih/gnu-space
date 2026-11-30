import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {LoginForm} from '../components/LoginForm';
import {signOut} from '../auth/session';
import {useRagStream} from '../hooks/useRagStream';
import {useAppStore} from '../store/useAppStore';

export function AISearchScreen() {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<{q: string; a: string}[]>([]);
  const token = useAppStore(s => s.authToken);
  const {state, ask} = useRagStream();
  const streaming = state.status === 'streaming';

  const onAsk = () => {
    const q = question.trim();
    if (!q || streaming) return;
    ask(q);
    setQuestion('');
  };

  // 스트림이 정상 완료되면 완성된 답변을 기록으로 옮긴다.
  useEffect(() => {
    if (state.status === 'done' && state.answer) {
      setHistory(prev => [{q: state.question, a: state.answer}, ...prev]);
    }
  }, [state.status, state.answer, state.question]);

  return (
    <KeyboardAvoidingView
      className="flex-1 p-4 bg-white"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View className="flex-row items-center justify-between">
        <Text className="text-[20px] font-bold text-[#111]">AI 캠퍼스 검색</Text>
        {token ? (
          <TouchableOpacity onPress={signOut} accessibilityRole="button">
            <Text className="text-[13px] text-[#0066cc]">로그아웃</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <Text className="text-[13px] text-[#888] mt-1 mb-3">예: 컴퓨터공학과 건물 어디야?</Text>

      {!token ? (
        <LoginForm />
      ) : (
        <>
        <View className="flex-row gap-2 mb-3">
          <TextInput
            className="flex-1 border border-[#ccc] rounded-lg px-3 text-[15px]"
            value={question}
            onChangeText={setQuestion}
            placeholder="질문을 입력하세요"
            onSubmitEditing={onAsk}
          />
          <TouchableOpacity className="bg-[#0066cc] px-4 rounded-lg justify-center min-w-14 items-center" onPress={onAsk} disabled={streaming}>
            {streaming ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text className="text-white font-semibold">질문</Text>
            )}
          </TouchableOpacity>
        </View>

        {state.status === 'error' ? (
          <Text className="text-[#c00] mb-2">
            AI 응답 실패 — {state.error ?? 'API 서버와 AI 서비스 상태를 확인하세요'}
          </Text>
        ) : null}

        {streaming || state.status === 'error' ? (
          <View className="bg-[#f5f7fa] p-3 rounded-lg mb-2.5">
            <Text className="font-semibold text-[#333] mb-1.5">Q. {state.question}</Text>
            <Text className="text-[#222] leading-5">
              {state.answer || (streaming ? '답변을 생성하는 중…' : '')}
            </Text>
          </View>
        ) : null}

        <FlatList
          data={history}
          keyExtractor={(_, i) => String(i)}
          renderItem={({item}) => (
            <View className="bg-[#f5f7fa] p-3 rounded-lg mb-2.5">
              <Text className="font-semibold text-[#333] mb-1.5">Q. {item.q}</Text>
              <Text className="text-[#222] leading-5">{item.a}</Text>
            </View>
          )}
          ListEmptyComponent={
            <Text className="text-[#999] text-center mt-6">질문하면 RAG 기반 답변이 표시됩니다.</Text>
          }
        />
        </>
      )}
    </KeyboardAvoidingView>
  );
}
