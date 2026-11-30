import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {createNavigationContainerRef, NavigationContainer} from '@react-navigation/native';
import {AppNavigator} from '../src/navigation/AppNavigator';

/** 화면에서 navigate() 하는 모든 라우트는 스택에 등록되어 있어야 한다(미등록이면 런타임에서만 실패한다). */
const REQUIRED_ROUTES = ['MainTabs', 'BuildingDetail', 'FloorMap', 'FloorPlan', 'Panorama'];

it('필수 라우트가 모두 스택에 등록되어 있다', () => {
  const ref = createNavigationContainerRef();
  const client = new QueryClient();
  let r!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    r = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <NavigationContainer ref={ref}>
          <AppNavigator />
        </NavigationContainer>
      </QueryClientProvider>,
    );
  });
  const registered = ref.getRootState().routeNames;
  for (const route of REQUIRED_ROUTES) {
    expect(registered).toContain(route);
  }
  ReactTestRenderer.act(() => r.unmount());
  client.clear();
});
