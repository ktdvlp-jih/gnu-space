---
name: postgis-query
description: Design, review, and verify PostgreSQL/PostGIS spatial queries for GNU-SPACE building locations and nearby search. Use when touching geography/geometry columns, coordinates, radius filters, spatial indexes, or distance calculations.
---

# GNU-SPACE PostGIS Query Workflow

## Inspect before writing

Read the real table definition, column type, SRID, nullability, indexes, and current query. Do not assume `geometry` or `geography`; do not assume SRID 4326 until verified. Confirm whether client input uses `lat, lon` and how the DB constructor expects coordinates.

## Query safety

- Parameterize every input.
- Validate latitude and longitude ranges.
- Validate radius minimum/maximum and use the same units as the existing API contract.
- Handle NULL or invalid stored coordinates according to existing business behavior.
- Avoid fetching all building coordinates for application-side distance calculations.

## Spatial correctness

- Choose `ST_DWithin` / `ST_Distance` based on actual column type and required distance semantics.
- Geography distance is generally expressed in meters; geometry distance follows the coordinate system's units. Never mix these assumptions.
- Verify SRID consistency and casts. Do not add casts that disable index use without checking the query plan.
- Verify whether the spatial index is GiST/SP-GiST and that the predicate can use it.
- For nearest-first results, use a deterministic secondary order such as a stable ID if appropriate to the existing behavior.

## Verification matrix

Test:

- known point with known nearby buildings
- zero or very small radius if allowed
- exact radius boundary
- no-result area
- latitude/longitude boundaries
- NULL coordinates
- invalid coordinates and invalid radius
- stable order for equal distances

Use `EXPLAIN` for query-plan inspection. Use `EXPLAIN ANALYZE` only in a safe environment and on representative bounded data; it executes the query. Do not run potentially expensive analysis on production without approval.

## Report

Show the SQL, input parameter semantics, verified SRID/type/units, relevant index, test results and any remaining assumptions. Do not assert performance improvement without measurement evidence.
