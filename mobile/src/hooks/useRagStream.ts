import {useCallback, useEffect, useRef, useState} from 'react';
import {RagStreamHandle, streamRag} from '../api/ragStream';
import {signOut} from '../auth/session';

export type RagStreamStatus = 'idle' | 'streaming' | 'done' | 'error';

export interface RagStreamState {
  status: RagStreamStatus;
  question: string;
  answer: string;
  sources: string[];
  error: string | null;
}

const IDLE: RagStreamState = {
  status: 'idle',
  question: '',
  answer: '',
  sources: [],
  error: null,
};

/** 질문 1건의 스트리밍 상태. 새 질문·언마운트 시 진행 중인 스트림을 취소한다. */
export function useRagStream() {
  const [state, setState] = useState<RagStreamState>(IDLE);
  const handle = useRef<RagStreamHandle | null>(null);

  const cancel = useCallback(() => {
    handle.current?.abort();
    handle.current = null;
  }, []);

  const ask = useCallback(
    (question: string) => {
      cancel();
      setState({...IDLE, status: 'streaming', question});
      handle.current = streamRag(question, {
        onSources: sources => setState(s => ({...s, sources})),
        onToken: text => setState(s => ({...s, answer: s.answer + text})),
        onDone: () => setState(s => ({...s, status: 'done'})),
        onError: (message, status) => {
          if (status === 401) {
            // 토큰 만료·무효 — 로그아웃해 로그인 화면으로 돌려보낸다
            signOut();
            setState({...IDLE});
            return;
          }
          setState(s => ({...s, status: 'error', error: message}));
        },
      });
    },
    [cancel],
  );

  useEffect(() => cancel, [cancel]);

  return {state, ask, cancel};
}
