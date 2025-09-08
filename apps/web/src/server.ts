type config = {
    hostname: string
    port: number
}

export type HttpRoute<Path extends string> = {
    method: "POST" | "GET"
    path: Path
    handler: (params: ExtractRouteParams<Path>, req: Request) => Promise<Response> | Response;
}

export type WebSocketRoute = {
    path: string
    handler: (...data: any[]) => void
}



type RouteError = { msg: string, code: number }
function isRouteError(r: unknown): r is RouteError {
    const e = (r as RouteError)
    return Boolean(e?.code && e?.msg)
}

type CompiledRoute = {
    originalPath: string;
    segments: string[];
    handler: (...args: any[]) => any;
}
// ~4.5x faster than new URL().pathname according to source: Trust me bro.ts
// URL format: protocol://host[:port]/pathname[?query][#fragment]
function extractPathname(url: string): string {
    const pathStart = url.indexOf('/', url.indexOf('://') + 3);
    if (pathStart === -1) return '/'; // no path? root

    let pathEnd = url.indexOf('?', pathStart);
    if (pathEnd === -1) pathEnd = url.indexOf('#', pathStart);
    if (pathEnd === -1) pathEnd = url.length;

    return url.slice(pathStart, pathEnd);
}

function compileHttpRoute<Path extends string>(
    route: HttpRoute<Path>
): CompiledRoute {
    return {
        originalPath: route.path,
        segments: route.path.split('/').filter(Boolean),
        handler: route.handler,
    }
}

function compileWsRoute(
    route: WebSocketRoute
): CompiledRoute {
    return {
        originalPath: route.path,
        segments: route.path.split('/').filter(Boolean),
        handler: route.handler,
    }
}


function matchRoute<Path extends string>(
    compiled: CompiledRoute,
    path: string
): ExtractRouteParams<Path> | null | RouteError {
    const pathSegments = path.split('/').filter(Boolean);
    if (compiled.segments.length !== pathSegments.length) return null;

    const params: Record<string, string> = {};

    for (let i = 0; i < compiled.segments.length; i++) {
        const r = compiled.segments[i];
        const p = pathSegments[i];

        if (!r || !p) {
            return { code: 400, msg: "Illegal route" };
        }

        if (r.startsWith(':')) {
            params[r.slice(1)] = decodeURIComponent(p);
        } else if (r !== p) {
            return null;
        }
    }

    return params as ExtractRouteParams<Path>;
}

type ExtractRouteParams<Path extends string> =
    Path extends `${string}/:${infer Param}/${infer Rest}`
    ? { [k in Param | keyof ExtractRouteParams<`/${Rest}`>]: string }
    : Path extends `${string}/:${infer Param}`
    ? { [k in Param]: string }
    : {};



export function ServerConfig({ hostname, port }: config, routes: { http: HttpRoute<any>[], ws?: WebSocketRoute[] }): Bun.Serve<CompiledRoute> {
    const httpRoutes = routes.http.map(compileHttpRoute)
    const wsRoutes = routes.ws?.map(compileWsRoute)

    return {
        port,
        hostname,
        fetch(req: Request, server: Bun.Server) {
            const pathname = extractPathname(req.url)

            if (wsRoutes) {
                for (const wsRoute of wsRoutes) {
                    const params = matchRoute(wsRoute, pathname)

                    if (params && !isRouteError(params)) {
                        const upgrade = server.upgrade(req, { data: wsRoute })
                        if (upgrade) {
                            return new Promise(() => { })
                        }
                    }
                }
            }


            for (const route of httpRoutes) {
                const params = matchRoute(route, pathname);
                if (isRouteError(params)) {
                    return new Response(params.msg, { status: params.code })
                }
                else if (params) {
                    return route.handler(params, req);
                }
            }

            return new Response('Not Found', { status: 404 });
        },
        websocket: {
            message(ws, msg) {
                ws.data.handler(msg)
                ws.publish(ws.data.originalPath, msg)
            },
            close(ws, _code, _reason) {
                ws.unsubscribe(ws.data.originalPath)
            },
            open(ws) {
                ws.subscribe(ws.data.originalPath)
            },
        }
    }
}