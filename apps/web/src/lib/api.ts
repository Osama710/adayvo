import { PROTOCOL_VERSION, type ErrorCode, type OpInput, type OpName, type OpResults } from '@adayvo/shared';

const ENDPOINT = '/api/hello';

export class ApiError extends Error {
  readonly code: ErrorCode | 'network';
  readonly status: number;
  constructor(code: ErrorCode | 'network', message: string, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

/** Difference between the server clock and this device's clock, learned from response `Date` headers. */
let clockOffsetMs = 0;

const randomHex = () => crypto.randomUUID().replaceAll('-', '');
/** One key per user action; reuse it only when retrying that same action. */
export const newIdempotencyKey = randomHex;

interface Reply {
  status: number;
  json: unknown;
}

async function send(op: string, payload: unknown, idem?: string): Promise<Reply> {
  const body = JSON.stringify({
    v: PROTOCOL_VERSION,
    id: crypto.randomUUID(),
    op,
    ts: Date.now() + clockOffsetMs,
    nonce: randomHex(),
    ...(idem ? { idem } : {}),
    payload,
  });
  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body,
    });
  } catch {
    throw new ApiError('network', 'Could not reach the server. Check your connection and try again.');
  }
  const serverTime = Date.parse(res.headers.get('date') ?? '');
  if (!Number.isNaN(serverTime)) clockOffsetMs = serverTime - Date.now();
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON error page */
  }
  return { status: res.status, json };
}

interface ErrBody { ok: false; error: { code: ErrorCode; message: string } }
const asErr = (j: unknown): ErrBody | null =>
  typeof j === 'object' && j !== null && (j as { ok?: unknown }).ok === false && typeof (j as ErrBody).error?.code === 'string'
    ? (j as ErrBody)
    : null;

/** Calls an allowlisted operation through the single gateway endpoint. */
export async function callOp<K extends OpName>(
  op: K,
  payload: OpInput<K>,
  opts: { idem?: string } = {},
): Promise<OpResults[K]> {
  let reply = await send(op, payload, opts.idem);
  // A device clock that is far off is corrected from the server's Date header, then the call is retried once.
  if (asErr(reply.json)?.error.message === 'The request has expired.') reply = await send(op, payload, opts.idem);

  const err = asErr(reply.json);
  if (err) throw new ApiError(err.error.code, err.error.message, reply.status);
  const ok = reply.json as { ok?: boolean; data?: unknown } | null;
  if (ok?.ok === true) return ok.data as OpResults[K];
  throw new ApiError('internal', 'Something went wrong. Please try again.', reply.status);
}
