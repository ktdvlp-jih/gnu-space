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
