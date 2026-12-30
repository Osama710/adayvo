# API specification (protocol v1)

One endpoint: `POST /api/hello`, `Content-Type: application/json`, `Origin` header required.

## Request envelope

```json
{
  "v": 1,
  "id": "<UUIDv4, client generated>",
  "op": "user.me",
  "ts": 1767225600000,
  "nonce": "<16-64 chars of A-Z a-z 0-9 _ ->",
  "idem": "<optional, 8-64 chars>",
  "payload": {}
}
```

Unknown fields are rejected. `ts` must be within 60 seconds of server time. A `nonce` can be used once.

## Response envelope

```json
{ "v": 1, "id": "<request id>", "ok": true, "data": {} }
{ "v": 1, "id": "<request id or null>", "ok": false, "error": { "code": "unauthorized", "message": "..." } }
```

Error codes: `bad_request` (400), `unauthorized` (401), `forbidden` (403), `not_found` (404), `rate_limited` (429), `replay` (409), `too_large` (413), `conflict` (409), `internal` (500). Messages are generic and never contain internals.

## Session cookie

`__Host-sid` (`sid` in plain-http development): `HttpOnly; Secure; SameSite=Lax; Path=/`, no `Domain`. The token is never present in a response body.

## Operations

| Operation | Auth | Payload | Result |
|---|---|---|---|
| `meta.ping` | none | `{}` | `{ pong: true }` |
| `auth.requestCode` | none | `{ email }` | `{ sent: true }` (same answer for known and unknown emails) |
| `auth.verifyCode` | none | `{ email, code }` | `{ user, isNewUser }` and sets the cookie |
| `auth.logout` | session | `{}` | `{ loggedOut: true }` and clears the cookie |
| `user.me` | session | `{}` | `{ user }` |
| `user.updateProfile` | session | `{ displayName?, timeZone?, locale? }` (at least one) | `{ user }`; supports `idem` |
| `session.list` | session | `{}` | `{ sessions: [{ id, current, createdAt, lastUsedAt, device }] }` |
| `session.revoke` | session | `{ sessionId }` (UUIDv4) | `{ revoked: true }`; `not_found` for unknown or foreign ids |

All identifiers in payloads and results are UUIDv4.

## Limits

Per IP: 120 requests per minute overall, plus a per-operation limit (for example 10 code requests per minute). Per address: 5 code requests and 10 verification attempts per 15 minutes.
