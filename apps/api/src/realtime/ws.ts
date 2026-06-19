import type { IncomingMessage, Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";

import { verifyAccessToken } from "../common/middleware/auth.js";

type RealtimeRecipient = {
  userId: string;
};

export type RealtimeEvent =
  | {
      type:
        | "session.ready"
        | "notification.created"
        | "notification.read"
        | "notification.read-all"
        | "report.updated"
        | "report.insight.updated";
      payload: Record<string, unknown>;
      createdAt: string;
    };

const activeConnections = new Map<string, Set<WebSocket>>();

function readAccessToken(request: IncomingMessage) {
  const requestUrl = new URL(request.url ?? "/ws", "http://localhost");
  return requestUrl.searchParams.get("token");
}

function registerConnection(userId: string, socket: WebSocket) {
  const current = activeConnections.get(userId) ?? new Set<WebSocket>();
  current.add(socket);
  activeConnections.set(userId, current);
}

function unregisterConnection(userId: string, socket: WebSocket) {
  const current = activeConnections.get(userId);

  if (!current) {
    return;
  }

  current.delete(socket);

  if (current.size === 0) {
    activeConnections.delete(userId);
  }
}

function send(socket: WebSocket, event: RealtimeEvent) {
  if (socket.readyState !== WebSocket.OPEN) {
    return;
  }

  socket.send(JSON.stringify(event));
}

export function initRealtimeServer(server: Server) {
  const wss = new WebSocketServer({
    server,
    path: "/ws"
  });

  wss.on("connection", (socket, request) => {
    const token = readAccessToken(request);

    if (!token) {
      socket.close(4401, "Missing access token");
      return;
    }

    try {
      const user = verifyAccessToken(token);

      registerConnection(user.id, socket);
      send(socket, {
        type: "session.ready",
        payload: {
          userId: user.id,
          role: user.role
        },
        createdAt: new Date().toISOString()
      });

      socket.on("close", () => {
        unregisterConnection(user.id, socket);
      });
    } catch {
      socket.close(4401, "Invalid access token");
    }
  });

  return wss;
}

export function emitRealtimeEvent(recipients: RealtimeRecipient[], event: Omit<RealtimeEvent, "createdAt">) {
  const uniqueUserIds = new Set(recipients.map((recipient) => recipient.userId));
  const message: RealtimeEvent = {
    ...event,
    createdAt: new Date().toISOString()
  };

  for (const userId of uniqueUserIds) {
    const sockets = activeConnections.get(userId);

    if (!sockets?.size) {
      continue;
    }

    for (const socket of sockets) {
      send(socket, message);
    }
  }
}
