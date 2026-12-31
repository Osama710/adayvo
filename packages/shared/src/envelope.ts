import { z } from 'zod';
import { zUuid } from './uuid';

export const PROTOCOL_VERSION = 1 as const;
export const MAX_BODY_BYTES = 16 * 1024;
export const TIMESTAMP_WINDOW_MS = 60_000;

const token = (min: number, max: number) =>
  z.string().min(min).max(max).regex(/^[A-Za-z0-9_-]+$/);

/** Every browser request to /api/hello has exactly this shape. Unknown fields are rejected. */
export const requestEnvelope = z
  .object({
    v: z.literal(PROTOCOL_VERSION),
    /** Client-generated UUIDv4, echoed in the response. */
    id: zUuid,
    /** Operation name, checked against a server-side allowlist. */
    op: z.string().min(3).max(64).regex(/^[a-z]+(\.[a-zA-Z]+)+$/),
    /** Client clock in epoch milliseconds, accepted within a short window. */
    ts: z.number().int(),
    /** Single-use random value for replay protection. */
    nonce: token(16, 64),
    /** Optional idempotency key for operations that support it. */
    idem: token(8, 64).optional(),
    payload: z.record(z.string(), z.unknown()).default({}),
  })
  .strict();

export type RequestEnvelope = z.infer<typeof requestEnvelope>;

export const ERROR_CODES = [
  'bad_request',
  'unauthorized',
  'forbidden',
  'not_found',
  'rate_limited',
  'replay',
  'too_large',
  'conflict',
  'internal',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ResponseOk<T = unknown> {
  v: typeof PROTOCOL_VERSION;
  id: string;
  ok: true;
  data: T;
}
export interface ResponseErr {
  v: typeof PROTOCOL_VERSION;
  id: string | null;
  ok: false;
  error: { code: ErrorCode; message: string };
}
export type ResponseEnvelope<T = unknown> = ResponseOk<T> | ResponseErr;
