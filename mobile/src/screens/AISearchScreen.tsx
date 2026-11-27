import React, {useState} from 'react';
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
import {useRagSearch} from '../hooks/useRagSearch';

export function AISearchScreen() {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<{q: string; a: string}[]>([]);
  const rag = useRagSearch();

  const onAsk = () => {
    const q = question.trim();
    if (!q) return;
    rag.mutate(q, {
      onSuccess: data => {
        setHistory(prev => [{q, a: data.answer}, ...prev]);
        setQuestion('');
      },
    });
  };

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
        <TouchableOpacity style={styles.button} onPress={onAsk} disabled={rag.isPending}>
          {rag.isPending ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.buttonText}>질문</Text>
          )}
        </TouchableOpacity>
      </View>

      {rag.isError ? (
        <Text style={styles.error}>
          AI 서비스 연결 실패 — AI_BASE_URL(기본 :8000) 확인
        </Text>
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
