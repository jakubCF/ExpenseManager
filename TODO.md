# Improvement To-Do List

## High Priority

- [x] Prevent line item expand/add/remove buttons from submitting the new-entry form.
- [x] Handle blank and string-valued numeric fields safely in expense editors.
- [x] Validate request bodies and allowed status values in the entry API.
- [x] Make entry updates preserve omitted fields, or explicitly reject incomplete replacement payloads.

## Reliability and Usability

- [x] Show visible error states when listing, creating, updating, or loading statistics fails.
- [x] Guard against stale filter requests overwriting newer results.
- [ ] Add automated coverage for API validation and core entry workflows when a test framework is introduced.

## Low Priority: Trusted Local-Network Deployment

- [ ] Replace database and MinIO fallback credentials with required configuration checks if deployment requirements change.
- [ ] Revisit authentication only if the app becomes reachable beyond the trusted local network; unauthenticated access is accepted for the current deployment.
- [ ] Revisit PostgreSQL TLS certificate validation if database connections leave the trusted local network.
