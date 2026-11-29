import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useRagStream} from '../hooks/useRagStream';

export function AISearchScreen() {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<{q: string; a: string}[]>([]);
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
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Text style={styles.title}>AI 캠퍼스 검색</Text>
      <Text style={styles.hint}>예: 컴퓨터공학과 건물 어디야?</Text>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={question}
          onChangeText={setQuestion}
          placeholder="질문을 입력하세요"
          onSubmitEditing={onAsk}
        />
        <TouchableOpacity style={styles.button} onPress={onAsk} disabled={streaming}>
          {streaming ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.buttonText}>질문</Text>
          )}
        </TouchableOpacity>
      </View>

      {state.status === 'error' ? (
        <Text style={styles.error}>
          AI 응답 실패 — {state.error ?? 'API 서버와 AI 서비스 상태를 확인하세요'}
        </Text>
      ) : null}

      {streaming || state.status === 'error' ? (
        <View style={styles.card}>
          <Text style={styles.question}>Q. {state.question}</Text>
          <Text style={styles.answer}>
            {state.answer || (streaming ? '답변을 생성하는 중…' : '')}
          </Text>
        </View>
      ) : null}

      <FlatList
        data={history}
        keyExtractor={(_, i) => String(i)}
        renderItem={({item}) => (
          <View style={styles.card}>
            <Text style={styles.question}>Q. {item.q}</Text>
            <Text style={styles.answer}>{item.a}</Text>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>질문하면 RAG 기반 답변이 표시됩니다.</Text>
        }
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, padding: 16, backgroundColor: '#fff'},
  title: {fontSize: 20, fontWeight: '700', color: '#111'},
  hint: {fontSize: 13, color: '#888', marginTop: 4, marginBottom: 12},
  inputRow: {flexDirection: 'row', gap: 8, marginBottom: 12},
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  button: {
    backgroundColor: '#0066cc',
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: 'center',
    minWidth: 56,
    alignItems: 'center',
  },
  buttonText: {color: '#fff', fontWeight: '600'},
  error: {color: '#c00', marginBottom: 8},
  card: {
    backgroundColor: '#f5f7fa',
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
  },
  question: {fontWeight: '600', color: '#333', marginBottom: 6},
  answer: {color: '#222', lineHeight: 20},
  empty: {color: '#999', textAlign: 'center', marginTop: 24},
});
