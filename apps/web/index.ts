import { NewMasterSqlite } from "./src/domains/data/sqlite";
import { gridDomain } from "./src/domains/grid";
import { ServerConfig } from "./src/server";

const masterDb = NewMasterSqlite()

const grid = await gridDomain(masterDb)

const http = [...grid.httpRoutes()]
const ws = [...grid.wsRoutes()]
const serverConfig = ServerConfig({ hostname: "localhost", port: 1337 }, { http, ws })

const server = Bun.serve(serverConfig)
console.log("server running at %s:%s", server.hostname, server.port)