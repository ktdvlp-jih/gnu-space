import React from 'react';
import './global.css';
import {NavigationContainer} from '@react-navigation/native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {restoreSession} from './src/auth/session';
import {AppNavigator} from './src/navigation/AppNavigator';

const queryClient = new QueryClient();

function App(): React.JSX.Element {
  // 저장된(만료되지 않은) 로그인 토큰 복원
  React.useEffect(() => {
    void restoreSession();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <NavigationContainer>
          <AppNavigator />
        </NavigationContainer>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

export default App;
