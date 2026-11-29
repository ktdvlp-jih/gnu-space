// 순수 TS 로직(SSE 파서·스트림 클라이언트) 테스트용 설정.
// jest.config.js 의 '@react-native/jest-preset' 는 현재 설치되어 있지 않아 `npm test` 가
// 실행되지 않는다(Phase 9 점검에서 발견, 의존성 설치는 승인 사항). 이 설정은 RN 런타임이
// 필요 없는 테스트만 대상으로, 이미 설치된 babel preset 만 사용한다.
module.exports = {
  testEnvironment: 'node',
  transform: {'^.+\\.[jt]sx?$': 'babel-jest'},
  testMatch: ['**/__tests__/**/*.test.ts'],
};
