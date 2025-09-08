import { Database } from "bun:sqlite"
import type { HttpRoute, WebSocketRoute } from "../../server"
import { randomUUIDv7 } from "bun"


export async function gridDomain(masterDb: Database): Promise<{ httpRoutes: () => HttpRoute<any>[], wsRoutes: () => WebSocketRoute[] }> {

    const indexHtml = await Bun.file(import.meta.dir + "/templates/index.html").text()

    const indexRoute: HttpRoute<"/"> = {
        method: "GET",
        path: "/",
        handler: () => new Response(indexHtml, { headers: { "Content-Type": "text/html" } })
    }

    const gridDataBinaryRoute: HttpRoute<"/grid-data"> = {
        method: "GET",
        path: "/grid-data",
        handler: () => {
            const file = Bun.file(masterDb.filename)
            return new Response(file, {
                headers: {
                    "Content-Type": "application/octet-stream",
                    "Cache-Control": "no-store"
                }
            })
        }
    }

    const gridUserChangesetsRoute: HttpRoute<"/user-changesets"> = {
        method: "GET",
        path: "/user-changesets",
        handler(_params, req) {
            const lastSyncCursor = req.url.split("lastSyncCursor=")[1]?.split("&")[0] || "";
            const q = masterDb.query<{ query: string }, string>("select query from user_changesets where id > ? order by id;")
            const res = q.all(lastSyncCursor)

            return new Response(JSON.stringify(res), { headers: { "Content-Type": "application/json" } })
        },
    }

    const latestUserChangesetRoute: HttpRoute<"/latest-cursor"> = {
        method: "GET",
        path: "/latest-cursor",
        handler(_params, _req) {
            const q = masterDb.query<{ id: string }, []>("select id from user_changesets order by id desc limit 1;")
            const id = q.get()?.id
            return new Response(id)
        },
    }

    return {
        httpRoutes() {
            return [indexRoute, gridDataBinaryRoute, gridUserChangesetsRoute, latestUserChangesetRoute]
        },
        wsRoutes() {
            return [{
                path: "/grid-events",
                handler: (query: string) => {
                    masterDb.run(query)
                    const csId = randomUUIDv7()
                    const userid = "userid"
                    const timestamp = Math.round(Date.now() / 1000)

                    masterDb.run(`insert into user_changesets(id, user_id, timestamp, query) values(?,?,?,?)`, [csId, userid, timestamp, query])
                }
            }]
        }
    }
}