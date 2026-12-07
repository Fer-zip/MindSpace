export type UserRole = 'ADMIN' | 'MEMBER' | 'VIEWER';

export type TicketStatus = 'DRAFT_AI' | 'TODO' | 'IN_PROGRESS' | 'DONE';

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export type TicketActionType =
  | 'CREATED'
  | 'AI_DRAFT_CREATED'
  | 'AI_APPROVED'
  | 'STATUS_CHANGED'
  | 'DUPLICATE_WARNING_OVERRIDE';

export interface Workspace {
  id: string;
  nombre: string;
  descripcion: string | null;
  fecha_creacion: string;
}

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  color_avatar: string;
}

export interface WorkspaceMember extends Usuario {
  rol: UserRole;
}

export interface Notebook {
  id: string;
  id_workspace: string;
  titulo: string;
  contenido: string;
  resumen: string;
  ultimo_editor_id: string | null;
  ultima_actualizacion: string;
}

export interface Ticket {
  id: string;
  id_workspace: string;
  id_notebook: string | null;
  titulo: string;
  descripcion: string;
  estado: TicketStatus;
  prioridad: TicketPriority;
  id_asignado: string | null;
  fecha_creacion: string;
  fecha_actualizacion: string;
}

export interface ActividadTicket {
  id: string;
  id_ticket: string;
  id_usuario: string;
  tipo_accion: TicketActionType;
  detalle: string;
  fecha_creacion: string;
}

export interface ExtractedTask {
  titulo: string;
  descripcion: string;
  prioridad: TicketPriority;
}

export interface DuplicateCheckResult {
  es_duplicado: boolean;
  similitud: number;
  ticket_relacionado_id: string | null;
  notebook_relacionado: string | null;
  razon: string;
}
