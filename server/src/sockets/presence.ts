import { Server, Socket } from 'socket.io';

interface PresenceUser {
  id: string;
  nombre: string;
  color_avatar: string;
  socketId: string;
}

const notebookPresence = new Map<string, Map<string, PresenceUser>>();

function getNotebookUsers(notebookId: string): PresenceUser[] {
  const roomMap = notebookPresence.get(notebookId);
  return roomMap ? Array.from(roomMap.values()) : [];
}

/**
 * Configura los eventos de Socket.io para presencia en vivo en Notebooks y sincronización del Kanban.
 */
export function registerSocketHandlers(io: Server): void {
  io.on('connection', (socket: Socket) => {
    socket.on('workspace:join', ({ workspaceId }: { workspaceId: string }) => {
      socket.join(`workspace:${workspaceId}`);
    });

    socket.on('kanban:sync', ({ workspaceId }: { workspaceId: string }) => {
      socket.to(`workspace:${workspaceId}`).emit('kanban:updated');
    });

    socket.on(
      'notebook:join',
      ({
        notebookId,
        user,
      }: {
        notebookId: string;
        user: { id: string; nombre: string; color_avatar: string };
      }) => {
        socket.join(`notebook:${notebookId}`);
        if (!notebookPresence.has(notebookId)) {
          notebookPresence.set(notebookId, new Map());
        }
        notebookPresence.get(notebookId)!.set(socket.id, {
          ...user,
          socketId: socket.id,
        });
        io.to(`notebook:${notebookId}`).emit('notebook:presence', getNotebookUsers(notebookId));
      }
    );

    socket.on('notebook:leave', ({ notebookId }: { notebookId: string }) => {
      socket.leave(`notebook:${notebookId}`);
      const roomMap = notebookPresence.get(notebookId);
      if (roomMap) {
        roomMap.delete(socket.id);
        io.to(`notebook:${notebookId}`).emit('notebook:presence', getNotebookUsers(notebookId));
      }
    });

    socket.on(
      'notebook:typing',
      ({
        notebookId,
        userName,
        userColor,
        isTyping,
      }: {
        notebookId: string;
        userName: string;
        userColor?: string;
        isTyping: boolean;
      }) => {
        socket
          .to(`notebook:${notebookId}`)
          .emit('notebook:typing', { userName, userColor, isTyping });
      }
    );

    socket.on(
      'notebook:update',
      ({
        notebookId,
        contenido,
        resumen,
      }: {
        notebookId: string;
        contenido: string;
        resumen?: string;
      }) => {
        socket.to(`notebook:${notebookId}`).emit('notebook:synced', { contenido, resumen });
      }
    );

    socket.on('disconnect', () => {
      for (const [notebookId, roomMap] of notebookPresence.entries()) {
        if (roomMap.delete(socket.id)) {
          io.to(`notebook:${notebookId}`).emit('notebook:presence', getNotebookUsers(notebookId));
        }
      }
    });
  });
}
