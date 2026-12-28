/* eslint-env jest */
// 네이티브 모듈이 필요한 라이브러리는 Jest(Node)에서 로드할 수 없으므로 대체한다.
jest.mock('react-native-maps', () => {
  const React = require('react');
  const {View} = require('react-native');
  const MapView = props => React.createElement(View, props, props.children);
  return {
    __esModule: true,
    default: MapView,
    Marker: props => React.createElement(View, props),
    PROVIDER_GOOGLE: 'google',
  };
});

jest.mock('react-native-vision-camera', () => {
  const React = require('react');
  const {View} = require('react-native');
  return {
    Camera: props => React.createElement(View, props),
    useCameraDevice: () => ({id: 'mock-back'}),
    useCameraPermission: () => ({hasPermission: true, requestPermission: jest.fn()}),
  };
});

jest.mock('react-native-webview', () => {
  const React = require('react');
  const {View} = require('react-native');
  // PanoramaView 가 ref.injectJavaScript 를 호출하므로 메서드를 가진 ref 를 제공한다
  const WebView = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({injectJavaScript: jest.fn()}));
    return React.createElement(View, props);
  });
  return {WebView};
});

jest.mock('@react-native-community/geolocation', () => ({
  getCurrentPosition: jest.fn(),
  watchPosition: jest.fn(() => 1),
  clearWatch: jest.fn(),
}));

// 보안 저장소(네이티브)는 Jest 에서 메모리 맵으로 대체한다.
jest.mock('react-native-keychain', () => {
  let stored = null;
  return {
    ACCESSIBLE: {WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly'},
    setGenericPassword: jest.fn(async (username, password) => {
      stored = {username, password};
      return {service: 'x', storage: 'mock'};
    }),
    getGenericPassword: jest.fn(async () => (stored ? {...stored, service: 'x', storage: 'mock'} : false)),
    resetGenericPassword: jest.fn(async () => {
      stored = null;
      return true;
    }),
  };
});

// 네이버 지도 네이티브 SDK(@mj-studio/react-native-naver-map)는 Jest 에서 로드할 수 없어 대체한다.
jest.mock('@mj-studio/react-native-naver-map', () => {
  const React = require('react');
  const {View} = require('react-native');
  return {
    NaverMapView: React.forwardRef((props, ref) => {
      React.useImperativeHandle(ref, () => ({animateCameraTo: jest.fn(), animateRegionTo: jest.fn()}));
      return React.createElement(View, props, props.children);
    }),
    NaverMapMarkerOverlay: props => React.createElement(View, props),
    NaverMapPathOverlay: props => React.createElement(View, props),
    addNaverMapAuthFailureListener: jest.fn(() => ({remove: jest.fn()})),
  };
});

// 블러(네이티브 뷰)는 Jest 에서 그릴 수 없어 빈 View 로 대체한다.
jest.mock('@react-native-community/blur', () => {
  const React = require('react');
  const {View} = require('react-native');
  return {BlurView: props => React.createElement(View, props)};
});

// 안전 영역 값(테스트에는 실제 화면이 없다) — 라이브러리가 제공하는 모의 구현
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// 제스처 처리 라이브러리: 네이티브 모듈이 없으므로 앱이 쓰는 두 컴포넌트를 기본 View·ScrollView 로 대체한다.
jest.mock('react-native-gesture-handler', () => {
  const {ScrollView, View} = require('react-native');
  return {__esModule: true, ScrollView, GestureHandlerRootView: View};
});

// Reanimated 는 네이티브 런타임(Worklets) 없이 불러올 수 없다(라이브러리의 Jest 대역도 RN 0.86 에서 초기화에 실패한다).
// 시트가 쓰는 것만 정적인 값으로 대신한다 — 움직임은 Jest 에서 검증하지 않고 판정 함수(lib/sheetRelease)를 따로 시험한다.
jest.mock('react-native-reanimated', () => {
  const {View} = require('react-native');
  return {
    __esModule: true,
    default: {View},
    Extrapolation: {CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity'},
    interpolate: () => 1,
    runOnJS: fn => fn,
    useAnimatedStyle: () => ({}),
    useSharedValue: value => ({value, get: () => value, set: () => {}}),
  };
});

// 바텀시트(Reanimated·네이티브 제스처)는 Jest 에서 움직일 수 없다 — 손잡이(머리)와 내용을 그대로 그린다.
jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react');
  const {FlatList, TouchableOpacity, View} = require('react-native');
  const BottomSheet = React.forwardRef((props, ref) => {
    // snapToIndex 는 그 단계로 가기 시작한 것처럼 onAnimate 를 부르고 바로 도착한 것처럼 onChange 를,
    // close() 는 onAnimate(→-1) 뒤 닫힘 애니메이션이 끝난 것처럼 onClose 를 부른다
    const current = React.useRef(props.index ?? 0);
    React.useImperativeHandle(ref, () => ({
      snapToIndex: i => {
        props.onAnimate?.(current.current, i);
        current.current = i;
        props.onChange?.(i);
      },
      expand: jest.fn(),
      // 실제 라이브러리처럼 닫힘(-1)으로 가기 시작했음을 먼저 알리고, 애니메이션이 끝난 것처럼 onClose
      close: () => {
        props.onAnimate?.(current.current, -1);
        current.current = -1;
        props.onClose?.();
      },
    }));
    // 처음 띄우는 애니메이션이 바로 끝난 것처럼 onChange 를 부른다
    React.useEffect(() => {
      props.onChange?.(props.index ?? 0);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const Handle = props.handleComponent;
    return React.createElement(View, null, Handle ? React.createElement(Handle) : null, props.children);
  });
  return {
    __esModule: true,
    default: BottomSheet,
    BottomSheetFlatList: FlatList,
    TouchableOpacity,
    useBottomSheetSpringConfigs: c => c,
  };
});
