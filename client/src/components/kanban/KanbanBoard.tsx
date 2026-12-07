import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Kanban, Plus } from "lucide-react";
import { Notebook, Ticket, TicketStatus, WorkspaceMember } from "../../types";
import { CreateTicketModal } from "./CreateTicketModal";
import { TicketDetailModal } from "./TicketDetailModal";

interface KanbanBoardProps {
  workspaceId: string;
  tickets: Ticket[];
  members: WorkspaceMember[];
  notebooks: Notebook[];
  currentUser: WorkspaceMember | null;
  onMoveTicket: (ticketId: string, nextStatus: TicketStatus) => Promise<void>;
  onRefresh: () => Promise<void>;
  onOpenNotebook: (notebookId: string) => void;
}

const COLUMNS: Array<{ key: TicketStatus; label: string; dot: string }> = [
  { key: "TODO", label: "POR HACER", dot: "bg-zinc-400" },
  { key: "IN_PROGRESS", label: "EN PROGRESO", dot: "bg-indigo-400" },
  { key: "DONE", label: "HECHO", dot: "bg-emerald-400" },
];

const PRIORITY_BADGE: Record<string, string> = {
  HIGH: "bg-red-500/15 text-red-400 border-red-500/30",
  MEDIUM: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  LOW: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
};

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  workspaceId,
  tickets,
  members,
  notebooks,
  currentUser,
  onMoveTicket,
  onRefresh,
  onOpenNotebook,
}) => {
  const [showCreate, setShowCreate] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const isViewer = currentUser?.rol === "VIEWER";

  const getMember = (id: string | null) => members.find((m) => m.id === id);

  const prevStatusMap: Record<TicketStatus, TicketStatus | null> = {
    DRAFT_AI: null,
    TODO: null,
    IN_PROGRESS: "TODO",
    DONE: "IN_PROGRESS",
  };

  const nextStatusMap: Record<TicketStatus, TicketStatus | null> = {
    DRAFT_AI: "TODO",
    TODO: "IN_PROGRESS",
    IN_PROGRESS: "DONE",
    DONE: null,
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950">
      <header className="px-6 py-3.5 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/40">
        <div className="flex items-center gap-2.5">
          <Kanban className="w-4 h-4 text-indigo-400" />
          <h2 className="font-semibold text-sm text-zinc-100">
            Tablero de Tareas
          </h2>
        </div>

        <button
          onClick={() => setShowCreate(true)}
          disabled={isViewer}
          title={isViewer ? "Modo solo lectura" : "Crear nuevo ticket"}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Crear Ticket
        </button>
      </header>

      <div className="flex-1 p-6 overflow-x-auto">
        <div className="grid grid-cols-3 gap-5 h-full min-w-[720px]">
          {COLUMNS.map((col) => {
            const colTickets = tickets.filter((t) => t.estado === col.key);
            return (
              <section
                key={col.key}
                className="flex flex-col rounded-xl bg-zinc-900/50 border border-zinc-800/80 p-3.5"
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                    <span className="text-xs font-semibold tracking-wider text-zinc-200">
                      {col.label}
                    </span>
                  </div>
                  <span className="text-xs text-zinc-500 font-medium">
                    {colTickets.length}
                  </span>
                </div>

                {colTickets.length === 0 ? (
                  <p className="text-xs text-zinc-600 px-1 py-2">
                    No hay tareas en esta columna.
                  </p>
                ) : (
                  <div className="space-y-3 overflow-y-auto flex-1">
                    {colTickets.map((ticket) => {
                      const assignee = getMember(ticket.id_asignado);
                      const prevStatus = prevStatusMap[ticket.estado];
                      const nextStatus = nextStatusMap[ticket.estado];

                      return (
                        <div
                          key={ticket.id}
                          onClick={() => setSelectedTicket(ticket)}
                          className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-indigo-500/50 cursor-pointer transition-colors flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-1.5">
                            <h4 className="text-xs font-semibold text-zinc-100 leading-snug">
                              {ticket.titulo}
                            </h4>
                            {ticket.descripcion && (
                              <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">
                                {ticket.descripcion}
                              </p>
                            )}
                            <div className="pt-0.5">
                              {ticket.id_notebook === null ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/25">
                                  ⚠️ Sin doc
                                </span>
                              ) : (
                                (() => {
                                  const nb = notebooks.find(
                                    (n) => n.id === ticket.id_notebook,
                                  );
                                  if (!nb) return null;
                                  return (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onOpenNotebook(nb.id);
                                      }}
                                      className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-indigo-500/10 text-indigo-300 border border-indigo-500/25 hover:bg-indigo-500/20 transition-colors"
                                    >
                                      {nb.titulo}
                                    </button>
                                  );
                                })()
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <span
                              className={`text-[10px] font-medium px-2 py-0.5 rounded border ${
                                PRIORITY_BADGE[ticket.prioridad]
                              }`}
                            >
                              {ticket.prioridad}
                            </span>

                            <div className="flex items-center gap-2">
                              {assignee && (
                                <div
                                  title={`Asignado a ${assignee.nombre}`}
                                  style={{
                                    backgroundColor: assignee.color_avatar,
                                  }}
                                  className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
                                >
                                  {assignee.nombre.charAt(0).toUpperCase()}
                                </div>
                              )}

                              {prevStatus && !isViewer && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onMoveTicket(ticket.id, prevStatus);
                                  }}
                                  title={`Retroceder a ${prevStatus}`}
                                  className="p-1 rounded bg-zinc-800 hover:bg-indigo-600 text-zinc-300 hover:text-white transition-colors"
                                >
                                  <ArrowLeft className="w-3 h-3" />
                                </button>
                              )}

                              {nextStatus && !isViewer && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onMoveTicket(ticket.id, nextStatus);
                                  }}
                                  title={`Mover a ${nextStatus}`}
                                  className="p-1 rounded bg-zinc-800 hover:bg-indigo-600 text-zinc-300 hover:text-white transition-colors"
                                >
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>

      {showCreate && currentUser && (
        <CreateTicketModal
          workspaceId={workspaceId}
          currentUser={currentUser}
          members={members}
          notebooks={notebooks}
          onClose={() => setShowCreate(false)}
          onCreated={onRefresh}
        />
      )}

      {selectedTicket && (
        <TicketDetailModal
          ticket={selectedTicket}
          members={members}
          notebooks={notebooks}
          currentUser={currentUser}
          onClose={() => setSelectedTicket(null)}
          onUpdated={onRefresh}
          onOpenNotebook={onOpenNotebook}
        />
      )}
    </div>
  );
};
