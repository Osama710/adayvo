import { z } from 'zod';

/**
 * Public identifiers are random UUIDv4 values. They are opaque handles only:
 * possession of one never grants access, the server always checks ownership.
 */
export const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isUuidV4 = (value: unknown): value is string =>
  typeof value === 'string' && UUID_V4.test(value);

export const zUuid = z.string().regex(UUID_V4, 'Invalid identifier');
