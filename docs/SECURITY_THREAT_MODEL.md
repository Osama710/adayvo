# Security threat model (phase 1)

Target baseline: OWASP ASVS Level 2. This document lists what is built and tested, and what is still open. It makes no claim of being unhackable; an independent assessment is required before public launch.

## Assets

Account identity and sessions; email addresses; later, health, nutrition, family and photo data.

## Threats and status

| Threat | Mitigation | Status |
|---|---|---|
| Access to another user's data (IDOR/BOLA) | Ownership in every query's WHERE clause; identity only from the session; opaque UUIDs | Built, tested (cross-user session tests) |
| Guessable identifiers | UUIDv4 only; integer keys never serialised; test scans every response | Built, tested |
| Mass assignment | Strict schemas; no field can select ids or ownership | Built, tested |
| Account enumeration | One flow for sign-up and sign-in; identical responses; generic errors | Built, tested |
| Code guessing | HMAC-stored 6-digit codes, 10 min expiry, 5 attempts, per-address and per-IP limits | Built, tested |
| Session theft or fixation | Random 256-bit tokens, stored hashed, HttpOnly Secure SameSite=Lax `__Host-` cookie, new session on every sign-in, revoke on logout | Built, tested |
| CSRF | Origin allowlist, SameSite=Lax, JSON-only content type | Built, tested |
| Replay | Timestamp window plus single-use nonces | Built, tested |
| Duplicate side effects | Idempotency keys on opted-in operations | Built, tested |
| SQL injection | Parameterised queries only; dynamic SQL limited to fixed column names | Built |
| Oversized or malformed input | 16 KB cap, strict parsing, generic errors | Built, tested |
| Information leakage | Generic errors, only error class names logged, no secrets in logs | Built |
| XSS | Strict CSP (`script-src 'self'`, no inline scripts or styles), HSTS, nosniff, frame-ancestors none, in `apps/web/public/_headers`; React escapes output; no `dangerouslySetInnerHTML` | Built; headers verified under `wrangler pages dev` |
| Login CSRF / code injection on the Google callback | One-time `state` consumed on first use, 10 min expiry, bound to the starting browser by an HttpOnly `SameSite=Strict` cookie; PKCE S256 | Built, tested |
| Forged or replayed Google ID token | RS256 only (rejects `none` and HMAC), signature against Google's published keys (cached, refreshed at most once a minute), issuer, audience, expiry, nonce, `email_verified` | Built, tested with locally signed tokens |
| Account takeover via Google linking | Identity keyed on Google's `sub`; link by email only when Google verified it; sessions of a never-verified account are revoked before linking; failures are one generic error | Built, tested |
| Google client secret exposure | Server-side only, set as a secret, never sent to the browser or logged; code exchange happens on the server | Built |
| Network inspection of payloads | TLS always; optional application-layer encryption (ECDH + AES-256-GCM) as defence in depth | Planned, behind a flag |
| Brute force and abuse at scale | D1 rate limits now; Cloudflare WAF rules later | Partly built |
| Dependency and secret leaks | CI audit and secret scanning | Planned |
| Data export and deletion | Operations to be added | Planned |

## Known limits and assumptions

- The Google code exchange and key fetch were tested against a faithful fake and locally signed tokens, not against Google itself (no network or credentials in the build environment). The first real sign-in is the real test.
- The PKCE verifier is stored in D1 in plain text for at most 10 minutes (it is useless without the one-time code and client secret). Encrypting it at rest is a possible hardening.

- Rate limiting by IP trusts `CF-Connecting-IP`, which is only reliable behind Cloudflare.
- Nonce and rate-limit counters are D1 writes; if traffic grows, move them to Durable Objects or Cloudflare's rate-limit binding.
- Application-layer encryption cannot hide data from the device that displays it; it only protects it in transit and from casual inspection.
- The mail provider adapter has not been tested against a live service.
