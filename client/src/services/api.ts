import {
  ActividadTicket,
  DuplicateCheckResult,
  Notebook,
  Ticket,
  TicketPriority,
  TicketStatus,
  Workspace,
  WorkspaceMember,
} from '../types';

const API_BASE = `${import.meta.env.VITE_API_URL ?? 'http://localhost:3001'}/api`;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Error HTTP ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  getWorkspaces: (): Promise<Workspace[]> => request('/workspaces'),

  createWorkspace: (payload: {
    nombre: string;
    descripcion?: string;
    creatorId?: string;
  }): Promise<Workspace> =>
    request('/workspaces', { method: 'POST', body: JSON.stringify(payload) }),

  updateWorkspace: (id: string, nombre: string): Promise<Workspace> =>
    request(`/workspaces/${id}`, { method: 'PATCH', body: JSON.stringify({ nombre }) }),

  deleteWorkspace: (id: string): Promise<void> =>
    request(`/workspaces/${id}`, { method: 'DELETE' }),

  getMembers: (workspaceId: string): Promise<WorkspaceMember[]> =>
    request(`/workspaces/${workspaceId}/members`),

  getAvailableUsers: (
    workspaceId: string
  ): Promise<Array<{ id: string; nombre: string; email: string; color_avatar: string }>> =>
    request(`/workspaces/${workspaceId}/available-users`),

  addWorkspaceMember: (
    workspaceId: string,
    payload: { id_usuario: string; rol: 'MEMBER' | 'VIEWER' }
  ): Promise<void> =>
    request(`/workspaces/${workspaceId}/members`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getWorkspaceActivity: (workspaceId: string): Promise<ActividadTicket[]> =>
    request(`/workspaces/${workspaceId}/activity`),

  getNotebooks: (workspaceId: string): Promise<Notebook[]> =>
    request(`/notebooks?workspaceId=${workspaceId}`),

  createNotebook: (payload: {
    id_workspace: string;
    titulo: string;
    contenido?: string;
    ultimo_editor_id?: string;
  }): Promise<Notebook> =>
    request('/notebooks', { method: 'POST', body: JSON.stringify(payload) }),

  updateNotebook: (
    id: string,
    payload: { titulo?: string; contenido: string; ultimo_editor_id?: string }
  ): Promise<Notebook> =>
    request(`/notebooks/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  deleteNotebook: (id: string): Promise<void> =>
    request(`/notebooks/${id}`, { method: 'DELETE' }),

  summarizeNotebook: (id: string): Promise<Notebook> =>
    request(`/notebooks/${id}/summarize`, { method: 'POST' }),

  getTickets: (workspaceId: string): Promise<Ticket[]> =>
    request(`/tickets?workspaceId=${workspaceId}`),

  createTicket: (payload: {
    id_workspace: string;
    id_notebook?: string | null;
    titulo: string;
    descripcion?: string;
    estado?: TicketStatus;
    prioridad?: TicketPriority;
    id_asignado?: string | null;
    userId: string;
    overrideDuplicate?: boolean;
    duplicateDetail?: string;
  }): Promise<Ticket> =>
    request('/tickets', { method: 'POST', body: JSON.stringify(payload) }),

  updateTicket: (
    id: string,
    payload: {
      titulo?: string;
      descripcion?: string;
      estado?: TicketStatus;
      prioridad?: TicketPriority;
      id_asignado?: string | null;
      id_notebook?: string | null;
      userId: string;
      overrideDuplicate?: boolean;
      duplicateDetail?: string;
    }
  ): Promise<Ticket> =>
    request(`/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  deleteTicket: (id: string): Promise<void> =>
    request(`/tickets/${id}`, { method: 'DELETE' }),

  getTicketActivity: (id: string): Promise<ActividadTicket[]> =>
    request(`/tickets/${id}/activity`),

  extractTasksWithAI: (payload: {
    rawText: string;
    workspaceId: string;
    userId: string;
    id_notebook?: string | null;
  }): Promise<Ticket[]> =>
    request('/ai/extract', { method: 'POST', body: JSON.stringify(payload) }),

  checkDuplicateWithAI: (payload: {
    workspaceId: string;
    titulo: string;
    descripcion?: string;
  }): Promise<DuplicateCheckResult> =>
    request('/ai/check-duplicate', { method: 'POST', body: JSON.stringify(payload) }),
};
