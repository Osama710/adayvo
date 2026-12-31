import type { ErrorCode } from '@adayvo/shared';

/** An expected failure that is safe to describe to the client. Anything else becomes `internal`. */
export class AppError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'AppError';
    this.code = code;
  }
}
