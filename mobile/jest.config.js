module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // Uniwind 의 global.css 는 Metro 가 처리한다. Jest 에서는 빈 모듈로 대체한다.
  moduleNameMapper: {'\\.css$': '<rootDir>/__mocks__/styleMock.js'},
  // ESM 으로 배포되는 패키지는 Jest 가 변환해야 한다.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native|@react-navigation|lucide-react-native|uniwind))',
  ],
};
