import React, { useEffect, useState } from "react";
import { BookOpen, Clock, Loader2, Save, X } from "lucide-react";
import {
  ActividadTicket,
  Notebook,
  Ticket,
  TicketPriority,
  TicketStatus,
  WorkspaceMember,
} from "../../types";
import { api } from "../../services/api";

interface TicketDetailModalProps {
  ticket: Ticket;
  members: WorkspaceMember[];
  notebooks: Notebook[];
  currentUser: WorkspaceMember | null;
  onClose: () => void;
  onUpdated: () => Promise<void>;
  onOpenNotebook: (notebookId: string) => void;
}

export const TicketDetailModal: React.FC<TicketDetailModalProps> = ({
  ticket,
  members,
  notebooks,
  currentUser,
  onClose,
  onUpdated,
  onOpenNotebook,
}) => {
  const [titulo, setTitulo] = useState(ticket.titulo);
  const [descripcion, setDescripcion] = useState(ticket.descripcion);
  const [estado, setEstado] = useState<TicketStatus>(ticket.estado);
  const [prioridad, setPrioridad] = useState<TicketPriority>(ticket.prioridad);
  const [idAsignado, setIdAsignado] = useState<string>(
    ticket.id_asignado ?? "",
  );
  const [idNotebook, setIdNotebook] = useState<string>(
    ticket.id_notebook ?? "",
  );
  const [activity, setActivity] = useState<ActividadTicket[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(true);
  const [saving, setSaving] = useState(false);

  const isViewer = currentUser?.rol === "VIEWER";
  const relatedNotebook = notebooks.find((n) => n.id === idNotebook) ?? null;

  useEffect(() => {
    api
      .getTicketActivity(ticket.id)
      .then(setActivity)
      .catch(() => {})
      .finally(() => setLoadingActivity(false));
  }, [ticket.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || isViewer || !titulo.trim()) return;
    setSaving(true);
    try {
      await api.updateTicket(ticket.id, {
        titulo: titulo.trim(),
        descripcion: descripcion.trim(),
        estado,
        prioridad,
        id_asignado: idAsignado || null,
        id_notebook: idNotebook || null,
        userId: currentUser.id,
      });
      await onUpdated();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const getMemberName = (id: string) =>
    members.find((m) => m.id === id)?.nombre ?? "Usuario";

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] rounded-xl bg-zinc-900 border border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
            Detalle del Ticket
          </span>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleSave}
          className="flex-1 overflow-y-auto p-5 space-y-5"
        >
          <div>
            <label className="text-xs font-medium text-zinc-400 block mb-1">
              Título
            </label>
            <input
              type="text"
              required
              disabled={isViewer}
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500 disabled:opacity-60"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-400 block mb-1">
              Descripción
            </label>
            <textarea
              rows={4}
              disabled={isViewer}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500 disabled:opacity-60"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-zinc-400 block mb-1">
                Estado
              </label>
              <select
                disabled={isViewer}
                value={estado}
                onChange={(e) => setEstado(e.target.value as TicketStatus)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-2 text-xs text-zinc-200 disabled:opacity-60"
              >
                <option value="TODO">POR HACER</option>
                <option value="IN_PROGRESS">EN PROGRESO</option>
                <option value="DONE">HECHO</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-400 block mb-1">
                Prioridad
              </label>
              <select
                disabled={isViewer}
                value={prioridad}
                onChange={(e) => setPrioridad(e.target.value as TicketPriority)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-2 text-xs text-zinc-200 disabled:opacity-60"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-400 block mb-1">
                Asignado
              </label>
              <select
                disabled={isViewer}
                value={idAsignado}
                onChange={(e) => setIdAsignado(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-2 text-xs text-zinc-200 disabled:opacity-60"
              >
                <option value="">Sin asignar</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-400 block mb-1">
              Notebook relacionado
            </label>
            <select
              disabled={isViewer}
              value={idNotebook}
              onChange={(e) => setIdNotebook(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-2 text-xs text-zinc-200 disabled:opacity-60"
            >
              <option value="">Ninguno</option>
              {notebooks.map((nb) => (
                <option key={nb.id} value={nb.id}>
                  {nb.titulo}
                </option>
              ))}
            </select>
            {!idNotebook && (
              <p className="mt-1.5 text-[11px] text-amber-400/90 leading-snug">
                ⚠️ Este ticket no tiene documentación vinculada. Se recomienda
                asociarlo a un Notebook para evitar pérdida de contexto.
              </p>
            )}
          </div>

          {relatedNotebook && (
            <div className="p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-indigo-300">
                <BookOpen className="w-4 h-4" />
                <span>
                  Notebook relacionado:{" "}
                  <strong>{relatedNotebook.titulo}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenNotebook(relatedNotebook.id);
                }}
                className="px-2.5 py-1 rounded text-xs bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                Abrir Notebook
              </button>
            </div>
          )}

          {/* Historial de Actividad */}
          <div className="pt-2 border-t border-zinc-800 space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Historial de Actividad
            </h4>
            {loadingActivity ? (
              <div className="flex items-center gap-2 text-xs text-zinc-500 py-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Cargando
                actividad...
              </div>
            ) : activity.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Sin registros de actividad.
              </p>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {activity.map((act) => (
                  <div
                    key={act.id}
                    className="p-2.5 rounded-md bg-zinc-950 border border-zinc-800/80 text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-indigo-400 text-[11px]">
                        {act.tipo_accion}
                      </span>
                      <span className="text-[10px] text-zinc-500">
                        {getMemberName(act.id_usuario)} •{" "}
                        {new Date(act.fecha_creacion).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-zinc-300 text-[11px]">{act.detalle}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-md text-xs text-zinc-300 hover:bg-zinc-800"
            >
              Cerrar
            </button>
            {!isViewer && (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Guardar Cambios
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
