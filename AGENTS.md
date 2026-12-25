# Project rules

- Certification (src/lib/certification, src/pages/Certification*.tsx): grading and certificate issuing happen only in the `submit_certification_assessment` database function; the browser never inserts attempts or certificates. Why: a certificate must not be forgeable from the client.
- The certification answer key exists in two places, `src/lib/certification/scenarios.ts` and that database function (docs/certification-setup.sql); change both together. Why: the browser shows feedback, the database decides the score.
- Certification access is an explicit admin-managed allowlist in `certification_access`, enforced by RLS and the grading function as well as route guards; never infer it from login, subscription or profile metadata. Why: only accounts the owner approves may take certification.
