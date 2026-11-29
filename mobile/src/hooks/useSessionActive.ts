import {useEffect, useState} from 'react';
import {AppState} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {AppStateName, isSessionActive} from '../lib/sessionActive';

/** 화면 포커스 + 앱 foreground 여부. 하드웨어 세션(카메라/GPS/센서)의 활성 조건으로 쓴다. */
export function useSessionActive(): boolean {
  const focused = useIsFocused();
  const [appState, setAppState] = useState<AppStateName>(AppState.currentState);

  useEffect(() => {
    const sub = AppState.addEventListener('change', setAppState);
    return () => sub.remove();
  }, []);

  return isSessionActive(focused, appState);
}
