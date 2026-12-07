import { io, Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

/**
 * Instancia única de Socket.io para presencia en vivo y sincronización del tablero.
 */
export const socket: Socket = io(SOCKET_URL, {
  autoConnect: true,
});
