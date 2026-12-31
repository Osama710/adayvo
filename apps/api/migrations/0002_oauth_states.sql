-- Short-lived records for in-progress Google sign-ins. A row is deleted the moment it is used.
CREATE TABLE oauth_states (
  state_hash TEXT PRIMARY KEY,   -- SHA-256 of the one-time `state` sent to Google
  binder_hash TEXT NOT NULL,     -- SHA-256 of a cookie value that ties the flow to one browser
  nonce TEXT NOT NULL,           -- must come back inside the signed ID token
  code_verifier TEXT NOT NULL,   -- PKCE secret, only ever sent to Google's token endpoint
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX idx_oauth_states_expiry ON oauth_states(expires_at);
