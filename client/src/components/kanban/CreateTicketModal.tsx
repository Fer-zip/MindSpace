import React, { useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { DuplicateCheckResult, Notebook, TicketPriority, WorkspaceMember } from '../../types';
import { api } from '../../services/api';

interface CreateTicketModalProps {
  workspaceId: string;
  currentUser: WorkspaceMember;
  members: WorkspaceMember[];
  notebooks: Notebook[];
  onClose: () => void;
  onCreated: () => Promise<void>;
}

export const CreateTicketModal: React.FC<CreateTicketModalProps> = ({
  workspaceId,
  currentUser,
  members,
  notebooks,
  onClose,
  onCreated,
}) => {
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [prioridad, setPrioridad] = useState<TicketPriority>('MEDIUM');
  const [idAsignado, setIdAsignado] = useState<string>('');
  const [idNotebook, setIdNotebook] = useState<string>('');
  const [checking, setChecking] = useState(false);
  const [duplicateAlert, setDuplicateAlert] = useState<DuplicateCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;
    setError(null);
    setChecking(true);

    try {
      const check = await api.checkDuplicateWithAI({
        workspaceId,
        titulo,
        descripcion,
      });

      if (check.es_duplicado) {
        setDuplicateAlert(check);
        setChecking(false);
        return;
      }

      await api.createTicket({
        id_workspace: workspaceId,
        id_notebook: idNotebook || null,
        titulo,
        descripcion,
        prioridad,
        id_asignado: idAsignado || null,
        userId: currentUser.id,
      });
      await onCreated();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al validar o crear ticket');
    } finally {
      setChecking(false);
    }
  };

  const handleOverride = async () => {
    setChecking(true);
    try {
      await api.createTicket({
        id_workspace: workspaceId,
        id_notebook: idNotebook || null,
        titulo,
        descripcion,
        prioridad,
        id_asignado: idAsignado || null,
        userId: currentUser.id,
        overrideDuplicate: true,
        duplicateDetail: `Alerta ignorada (${duplicateAlert?.similitud}% similitud): ${duplicateAlert?.razon}`,
      });
      await onCreated();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al crear ticket');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <h3 className="font-semibold text-sm text-zinc-100">Crear Nuevo Ticket</h3>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="text-xs font-medium text-zinc-400 block mb-1">Título</label>
            <input
              type="text"
              required
              value={titulo}
              onChange={(e) => {
                setTitulo(e.target.value);
                setDuplicateAlert(null);
              }}
              placeholder="Ej: Crear sistema de login con tokens y sesión"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-400 block mb-1">Descripción</label>
            <textarea
              rows={3}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Detalles técnicos o criterios de aceptación..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-zinc-400 block mb-1">Prioridad</label>
              <select
                value={prioridad}
                onChange={(e) => setPrioridad(e.target.value as TicketPriority)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-xs text-zinc-200"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-400 block mb-1">Asignar a</label>
              <select
                value={idAsignado}
                onChange={(e) => setIdAsignado(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-xs text-zinc-200"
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
              value={idNotebook}
              onChange={(e) => setIdNotebook(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-xs text-zinc-200"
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
                ⚠️ Este ticket no tiene documentación vinculada. Se recomienda asociarlo a un Notebook para evitar pérdida de contexto.
              </p>
            )}
          </div>

          {duplicateAlert && (
            <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/40 space-y-2">
              <div className="flex items-start gap-2 text-amber-300 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Alerta de Duplicidad ({duplicateAlert.similitud}% de similitud)
                </span>
              </div>
              <p className="text-xs text-amber-200/90 leading-relaxed">{duplicateAlert.razon}</p>
              {duplicateAlert.notebook_relacionado && (
                <p className="text-[11px] text-amber-300/80">
                  Notebook relacionado: <strong>{duplicateAlert.notebook_relacionado}</strong>
                </p>
              )}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleOverride}
                  disabled={checking}
                  className="px-3 py-1.5 rounded text-xs bg-amber-600 hover:bg-amber-500 text-white font-medium"
                >
                  Continuar de todas formas
                </button>
              </div>
            </div>
          )}

          {error && <p className="text-xs text-red-400">{error}</p>}

          {!duplicateAlert && (
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-md text-xs text-zinc-300 hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={checking}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
              >
                {checking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {checking ? 'Validando con IA...' : 'Validar y Crear'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
