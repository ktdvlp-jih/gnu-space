import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'gnuspace:isPublic';

/**
 * 기존 SecurityConfig 는 anyRequest().authenticated() 로 기본 차단이었다.
 * JwtAuthGuard 를 전역 등록하고, 공개 엔드포인트만 이 데코레이터로 허용한다.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
