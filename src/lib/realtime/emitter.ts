import type { Server as SocketIOServer } from "socket.io";

const globalForSocket = globalThis as unknown as {
  sempatiIO?: SocketIOServer;
};

export function setSocketServer(io: SocketIOServer): void {
  globalForSocket.sempatiIO = io;
}

export function getSocketServer(): SocketIOServer | undefined {
  return globalForSocket.sempatiIO;
}

export function emitRealtimeEvent(
  room: string,
  event: string,
  payload: Record<string, unknown>
): void {
  const io = getSocketServer();
  if (!io) return;
  io.to(room).emit(event, {
    ...payload,
    timestamp: new Date().toISOString(),
  });
}
