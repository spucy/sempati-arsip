import "next/dist/server/node-environment-baseline.js";
import { createServer } from "node:http";
import next from "next";
import { Server as SocketIOServer } from "socket.io";
import { prisma } from "./lib/db/prisma";
import { hashSessionToken, SESSION_COOKIE_NAME } from "./lib/auth/session";
import { setSocketServer } from "./lib/realtime/emitter";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME ?? "0.0.0.0";
const port = Number(process.env.PORT ?? 3000);

function parseCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === name) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    handle(req, res);
  });

  const io = new SocketIOServer(httpServer, {
    path: "/socket.io",
    cors: {
      origin: false,
    },
  });

  io.use(async (socket, nextMiddleware) => {
    try {
      const token = parseCookieValue(
        socket.handshake.headers.cookie,
        SESSION_COOKIE_NAME
      );
      if (!token) {
        return nextMiddleware(new Error("Unauthorized"));
      }

      const tokenHash = hashSessionToken(token);
      const session = await prisma.session.findUnique({
        where: { tokenHash },
        include: {
          user: {
            include: {
              userRoles: { include: { role: true } },
            },
          },
        },
      });

      if (
        !session ||
        session.revokedAt ||
        session.expiresAt <= new Date() ||
        !session.user.isActive
      ) {
        return nextMiddleware(new Error("Session expired"));
      }

      const roleCode = session.user.userRoles[0]?.role.code ?? "ARSIPARIS";
      socket.data.userId = session.user.id;
      socket.data.unitId = session.user.unitId;
      socket.data.roleCode = roleCode;
      socket.data.dataScope = session.user.dataScope;

      return nextMiddleware();
    } catch {
      return nextMiddleware(new Error("Auth error"));
    }
  });

  io.on("connection", (socket) => {
    const { userId, unitId, roleCode, dataScope } = socket.data as {
      userId: string;
      unitId: string;
      roleCode: string;
      dataScope: string;
    };

    socket.join(`user:${userId}`);
    socket.join(`unit:${unitId}`);
    socket.join(`role:${roleCode}`);
    if (roleCode === "ADMIN" || dataScope === "CROSS_UNIT") {
      socket.join("scope:CROSS_UNIT");
    }
  });

  setSocketServer(io);

  httpServer.listen(port, hostname, () => {
    console.log(`> SEMPATI siap berjalan di http://localhost:${port}`);
  });
});
