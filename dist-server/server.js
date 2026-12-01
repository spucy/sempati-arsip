"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("next/dist/server/node-environment-baseline.js");
const node_http_1 = require("node:http");
const next_1 = __importDefault(require("next"));
const socket_io_1 = require("socket.io");
const prisma_1 = require("./lib/db/prisma");
const session_1 = require("./lib/auth/session");
const emitter_1 = require("./lib/realtime/emitter");
const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME ?? "0.0.0.0";
const port = Number(process.env.PORT ?? 3000);
function parseCookieValue(cookieHeader, name) {
    if (!cookieHeader)
        return null;
    const parts = cookieHeader.split(";");
    for (const part of parts) {
        const [rawKey, ...rest] = part.trim().split("=");
        if (rawKey === name) {
            return decodeURIComponent(rest.join("="));
        }
    }
    return null;
}
const app = (0, next_1.default)({ dev, hostname, port });
const handle = app.getRequestHandler();
app.prepare().then(() => {
    const httpServer = (0, node_http_1.createServer)((req, res) => {
        handle(req, res);
    });
    const io = new socket_io_1.Server(httpServer, {
        path: "/socket.io",
        cors: {
            origin: false,
        },
    });
    io.use(async (socket, nextMiddleware) => {
        try {
            const token = parseCookieValue(socket.handshake.headers.cookie, session_1.SESSION_COOKIE_NAME);
            if (!token) {
                return nextMiddleware(new Error("Unauthorized"));
            }
            const tokenHash = (0, session_1.hashSessionToken)(token);
            const session = await prisma_1.prisma.session.findUnique({
                where: { tokenHash },
                include: {
                    user: {
                        include: {
                            userRoles: { include: { role: true } },
                        },
                    },
                },
            });
            if (!session ||
                session.revokedAt ||
                session.expiresAt <= new Date() ||
                !session.user.isActive) {
                return nextMiddleware(new Error("Session expired"));
            }
            const roleCode = session.user.userRoles[0]?.role.code ?? "ARSIPARIS";
            socket.data.userId = session.user.id;
            socket.data.unitId = session.user.unitId;
            socket.data.roleCode = roleCode;
            socket.data.dataScope = session.user.dataScope;
            return nextMiddleware();
        }
        catch {
            return nextMiddleware(new Error("Auth error"));
        }
    });
    io.on("connection", (socket) => {
        const { userId, unitId, roleCode, dataScope } = socket.data;
        socket.join(`user:${userId}`);
        socket.join(`unit:${unitId}`);
        socket.join(`role:${roleCode}`);
        if (roleCode === "ADMIN" || dataScope === "CROSS_UNIT") {
            socket.join("scope:CROSS_UNIT");
        }
    });
    (0, emitter_1.setSocketServer)(io);
    httpServer.listen(port, hostname, () => {
        console.log(`> SEMPATI siap berjalan di http://localhost:${port}`);
    });
});
//# sourceMappingURL=server.js.map