module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'module:react-native-dotenv',
      {
        moduleName: '@env',
        path: '.env',
        safe: false,
        allowUndefined: true,
      },
    ],
    // Reanimated 4 worklet 변환 — 반드시 마지막 플러그인이어야 한다
    'react-native-worklets/plugin',
  ],
};
