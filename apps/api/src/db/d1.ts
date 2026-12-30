import type { SqlClient } from './sql';

export function d1Client(db: D1Database): SqlClient {
  return {
    async run(sql, ...params) {
      const result = await db.prepare(sql).bind(...params).run();
      return { changes: result.meta.changes ?? 0 };
    },
    async first<T>(sql: string, ...params: (string | number | null)[]) {
      return (await db.prepare(sql).bind(...params).first<T>()) ?? null;
    },
    async all<T>(sql: string, ...params: (string | number | null)[]) {
      return (await db.prepare(sql).bind(...params).all<T>()).results;
    },
  };
}
