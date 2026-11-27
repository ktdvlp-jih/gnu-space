# GNU-SPACE Core API (NestJS + Fastify) — context: repo root
#
# 기존 backend/Dockerfile(Spring Boot)과 동일한 계약을 유지한다:
#   - 8080 노출
#   - GET /actuator/health 로 liveness 확인 가능
#   - 환경변수 키: DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD/JWT_SECRET/SERVER_PORT

FROM node:22-alpine AS build
WORKDIR /workspace
# 의존성 레이어를 소스와 분리해 캐시를 활용한다
COPY backend-nestjs/package.json backend-nestjs/package-lock.json ./
RUN npm ci
COPY backend-nestjs/tsconfig.json backend-nestjs/tsconfig.build.json backend-nestjs/nest-cli.json ./
COPY backend-nestjs/src ./src
# nest-cli.json 의 assets 설정이 마이그레이션 SQL·저널을 dist 로 복사한다
RUN npm run build

FROM node:22-alpine AS deps
WORKDIR /workspace
COPY backend-nestjs/package.json backend-nestjs/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
# 루트로 실행하지 않는다 (node 이미지의 기본 비권한 사용자)
COPY --from=deps --chown=node:node /workspace/node_modules ./node_modules
COPY --from=build --chown=node:node /workspace/dist ./dist
COPY --chown=node:node backend-nestjs/package.json ./
USER node
EXPOSE 8080
# Node 22 는 global fetch 를 제공하므로 wget/curl 설치가 필요 없다.
HEALTHCHECK --interval=15s --timeout=5s --retries=8 --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.SERVER_PORT||8080)+'/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/main.js"]
