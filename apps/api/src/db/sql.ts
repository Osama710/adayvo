export type SqlValue = string | number | null;

/**
 * The only database surface the application uses. D1 implements it today;
 * a PostgreSQL adapter can implement it later without touching services.
 * Always pass user input as parameters, never by string concatenation.
 */
export interface SqlClient {
  run(sql: string, ...params: SqlValue[]): Promise<{ changes: number }>;
  first<T>(sql: string, ...params: SqlValue[]): Promise<T | null>;
  all<T>(sql: string, ...params: SqlValue[]): Promise<T[]>;
}
