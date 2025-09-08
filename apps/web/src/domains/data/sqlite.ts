import { randomUUIDv7 } from "bun"
import { Database } from "bun:sqlite"
export function NewMasterSqlite(): Database {
    const db = new Database("master.sqlite", { create: true })


    db.run("create table if not exists grid(id TEXT PRIMARY KEY, name TEXT, age INTEGER);")
    db.run("create table if not exists user_changesets(id TEXT PRIMARY KEY, user_id text, timestamp int, query text);")

    // Pure science...
    const res = db.prepare(`SELECT COUNT(*) as count FROM grid`).get() as { count: number }

    if (res.count === 0) {
        db.run(`
            WITH seed(id, name, age) AS (
            SELECT '${randomUUIDv7()}', 'Alice', 30 UNION ALL
            SELECT '${randomUUIDv7()}', 'Bob', 25 UNION ALL
            SELECT '${randomUUIDv7()}', 'Charlie', 35
            )
            INSERT INTO grid(id, name, age)
            SELECT id, name, age FROM seed;
        `);

    }

    return db
}