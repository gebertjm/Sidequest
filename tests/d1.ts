import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

// Run the production SQL against SQLite, rather than mirroring the gate in a mock.
export function testDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync("migrations/0001_image_requests.sql", "utf8"));
  function prepare(sql: string, values: unknown[] = []) {
    const args = values.map((value) =>
      value instanceof ArrayBuffer ? new Uint8Array(value) : value,
    );
    return {
      bind: (...next: unknown[]) => prepare(sql, next),
      async first() {
        const result = sqlite.prepare(sql).get(...(args as never[])) as
          Record<string, unknown> | undefined;
        if (!result) return null;
        if (result.image instanceof Uint8Array)
          result.image = Array.from(result.image);
        return result;
      },
      async run() {
        const result = sqlite.prepare(sql).run(...(args as never[]));
        return { success: true, meta: { changes: Number(result.changes) } };
      },
    };
  }
  const db = {
    prepare,
    async batch(statements: { run: () => Promise<unknown> }[]) {
      sqlite.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  };
  return { db: db as unknown as D1Database, sqlite };
}
