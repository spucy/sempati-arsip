"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setSocketServer = setSocketServer;
exports.getSocketServer = getSocketServer;
exports.emitRealtimeEvent = emitRealtimeEvent;
const globalForSocket = globalThis;
function setSocketServer(io) {
    globalForSocket.sempatiIO = io;
}
function getSocketServer() {
    return globalForSocket.sempatiIO;
}
function emitRealtimeEvent(room, event, payload) {
    const io = getSocketServer();
    if (!io)
        return;
    io.to(room).emit(event, {
        ...payload,
        timestamp: new Date().toISOString(),
    });
}
//# sourceMappingURL=emitter.js.map