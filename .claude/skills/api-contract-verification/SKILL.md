---
name: api-contract-verification
description: Compare legacy Spring Boot, target NestJS, FastAPI, and React Native API contracts. Use when migrating endpoints, changing DTOs, debugging integration mismatches, or preparing a backend cutover.
---

# GNU-SPACE API Contract Verification

## Inputs to inspect

- Legacy Spring Controller, request DTO, response DTO, service mapping and exception handling
- Actual HTTP response where the legacy application can safely run
- NestJS Controller, DTO, pipes, serializer and exception filters
- React Native Axios client, TypeScript interfaces and calling screens
- FastAPI Pydantic request/response models for AI endpoints
- OpenAPI specification if maintained, but do not assume it is current without comparison

## Contract matrix

For each endpoint record:

| Field | Required inspection |
|---|---|
| HTTP | method, path, content type |
| Input | path params, query params, body, required/optional, defaults |
| Output | JSON keys, types, nullable fields, array/object nesting |
| Status | success and failure status codes |
| Error | error body, code/message format |
| Auth | public/protected, token type, claims/expiry |
| Behavior | sorting, pagination, empty state, boundary cases |

## Comparison method

1. Use identical fixtures and request parameters for old and new implementations.
2. Compare JSON structurally, not by visual inspection alone.
3. Verify missing vs null vs empty-string behavior.
4. Verify numeric vs string serialization and identifier formats.
5. Check list ordering and default parameter behavior.
6. Check authorization, expired token, malformed input, and not-found handling.
7. For spatial endpoints, compare exact result IDs and distance units.
8. Convert every discovered mismatch into a regression test.

Do not silently modify the mobile app to accommodate an accidental backend regression. First decide whether the old contract was intentional or defective, document the decision, and get approval for breaking changes.

## Deliverable

Return a per-endpoint status: `compatible`, `incompatible`, `not-tested`, or `blocked`. Include exact evidence and the smallest corrective change. Do not mark a route compatible because it merely returns HTTP 200.
