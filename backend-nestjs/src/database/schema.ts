import { sql } from 'drizzle-orm';
import {
  bigint,
  bigserial,
  boolean,
  customType,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

// PostGIS / pgvector 타입은 Drizzle 기본 타입에 없다.
// 공간 연산은 Raw SQL 로 처리하므로 컬럼 선언만 맞춘다.
const geographyPoint = customType<{ data: string }>({
  dataType: () => 'geography(Point,4326)',
});

const geographyPolygon = customType<{ data: string }>({
  dataType: () => 'geography(Polygon,4326)',
});

const geometryPolygon = customType<{ data: string }>({
  dataType: () => 'geometry(Polygon,4326)',
});

const vector1536 = customType<{ data: number[] }>({
  dataType: () => 'vector(1536)',
});

export const campus = pgTable('campus', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  bounds: geometryPolygon('bounds'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const building = pgTable('building', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  campusId: bigint('campus_id', { mode: 'number' })
    .notNull()
    .references(() => campus.id),
  legacyBuildNum: integer('legacy_build_num').notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  location: geographyPoint('location').notNull(),
  // 0001: 외곽 폴리곤. 현재는 점 주변 20m 버퍼 근사값(footprint_source='approx-buffer-20m').
  // 트리거(building_default_footprint)가 채우므로 INSERT 시 지정하지 않아도 된다.
  footprint: geographyPolygon('footprint'),
  footprintSource: varchar('footprint_source', { length: 30 }),
  college: varchar('college', { length: 50 }),
  wifi: boolean('wifi').notNull().default(false),
  imageUrl: text('image_url'),
  description: text('description'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const buildingAlias = pgTable('building_alias', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  buildingId: bigint('building_id', { mode: 'number' })
    .notNull()
    .references(() => building.id, { onDelete: 'cascade' }),
  aliasName: varchar('alias_name', { length: 100 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const department = pgTable('department', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  buildingId: bigint('building_id', { mode: 'number' })
    .notNull()
    .references(() => building.id, { onDelete: 'cascade' }),
  deptName: varchar('dept_name', { length: 100 }).notNull(),
  roomNumber: integer('room_number'),
  description: text('description'),
  webPage: varchar('web_page', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** 0003: 건물별 층 안내(층별 시설 목록). 출처: 학교 캠퍼스맵. */
export const buildingFloorInfo = pgTable('building_floor_info', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  buildingId: bigint('building_id', { mode: 'number' })
    .notNull()
    .references(() => building.id, { onDelete: 'cascade' }),
  kind: varchar('kind', { length: 10 }).notNull(),
  floorLabel: varchar('floor_label', { length: 60 }).notNull(),
  floorMin: integer('floor_min'),
  floorMax: integer('floor_max'),
  items: jsonb('items').notNull(),
  note: text('note'),
  source: varchar('source', { length: 60 }).notNull(),
  collectedAt: text('collected_at').notNull(),
});

/** 0002: 층별 벡터 도식. floor_map(이미지 경로, 기존 API 계약)과 별개다. */
export const floorPlan = pgTable('floor_plan', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  buildingId: bigint('building_id', { mode: 'number' })
    .notNull()
    .references(() => building.id, { onDelete: 'cascade' }),
  floor: integer('floor').notNull(),
  layout: jsonb('layout').notNull(),
  source: varchar('source', { length: 60 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const floorMap = pgTable('floor_map', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  buildingId: bigint('building_id', { mode: 'number' })
    .notNull()
    .references(() => building.id, { onDelete: 'cascade' }),
  floor: integer('floor').notNull(),
  mapPath: text('map_path'),
  layoutData: jsonb('layout_data'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// FastAPI(ai-service)가 쓰기 주체인 테이블. NestJS 는 스키마만 알고 변경하지 않는다.
export const campusDocument = pgTable('campus_document', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  campusId: bigint('campus_id', { mode: 'number' })
    .notNull()
    .references(() => campus.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 200 }).notNull(),
  content: text('content').notNull(),
  sourceType: varchar('source_type', { length: 50 }),
  embedding: vector1536('embedding'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** 위도 = ST_Y, 경도 = ST_X (geography 는 (lon, lat) 순서로 저장) */
export const latitudeSql = sql<number>`ST_Y(${building.location}::geometry)`;
export const longitudeSql = sql<number>`ST_X(${building.location}::geometry)`;

export const schema = {
  campus,
  building,
  buildingAlias,
  department,
  floorMap,
  campusDocument,
};
