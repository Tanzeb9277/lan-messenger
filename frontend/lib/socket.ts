"use client";

import { io, Socket } from "socket.io-client";
import { getBackendUrl } from "./backend-url";

let socket: Socket | null = null;

export function getSocket(token: string): Socket {
  if (socket) {
    socket.auth = { token };
    if (socket.connected) {
      socket.disconnect();
    }
    socket.connect();
    return socket;
  }

  socket = io(getBackendUrl(), {
    auth: { token },
    autoConnect: false,
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket.removeAllListeners();
    socket = null;
  }
}
