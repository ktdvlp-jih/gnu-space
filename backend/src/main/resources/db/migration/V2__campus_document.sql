-- Phase 5: RAG용 pgvector
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE campus_document (
    id          BIGSERIAL PRIMARY KEY,
    campus_id   BIGINT NOT NULL REFERENCES campus(id) ON DELETE CASCADE,
    title       VARCHAR(200) NOT NULL,
    content     TEXT NOT NULL,
    source_type VARCHAR(50),
    embedding   vector(1536),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_campus_document_embedding ON campus_document
    USING hnsw (embedding vector_cosine_ops);

CREATE INDEX idx_campus_document_campus ON campus_document (campus_id);
