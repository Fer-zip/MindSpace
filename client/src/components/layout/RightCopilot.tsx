import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  Edit3,
  FileText,
  Loader2,
  PanelRightClose,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DuplicateCheckResult, Ticket, WorkspaceMember } from '../../types';
import { api } from '../../services/api';

interface RightCopilotProps {
  workspaceId: string;
  currentUser: WorkspaceMember | null;
  draftTickets: Ticket[];
  isOpen: boolean;
  onRefresh: () => Promise<void>;
  onClose: () => void;
}

export const RightCopilot: React.FC<RightCopilotProps> = ({
  workspaceId,
  currentUser,
  draftTickets,
  isOpen,
  onRefresh,
  onClose,
}) => {
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<{
    ticketId: string;
    result: DuplicateCheckResult;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isViewer = currentUser?.rol === 'VIEWER';

  const handleExtract = async () => {
    if (!rawText.trim() || !currentUser || isViewer) return;
    setError(null);
    setExtracting(true);
    try {
      await api.extractTasksWithAI({
        rawText,
        workspaceId,
        userId: currentUser.id,
      });
      setRawText('');
      setFileName(null);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al destilar con IA');
    } finally {
      setExtracting(false);
    }
  };

  const handleApprove = async (ticket: Ticket, override = false) => {
    if (!currentUser || isViewer) return;
    setError(null);
    setCheckingId(ticket.id);

    try {
      if (!override) {
        const check = await api.checkDuplicateWithAI({
          workspaceId,
          titulo: ticket.titulo,
          descripcion: ticket.descripcion,
        });
        if (check.es_duplicado) {
          setDuplicateWarning({ ticketId: ticket.id, result: check });
          setCheckingId(null);
          return;
        }
      }

      await api.updateTicket(ticket.id, {
        estado: 'TODO',
        userId: currentUser.id,
        overrideDuplicate: override,
        duplicateDetail: override
          ? `Aprobado omitiendo alerta (${duplicateWarning?.result.similitud}%): ${duplicateWarning?.result.razon}`
          : undefined,
      });
      setDuplicateWarning(null);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al aprobar borrador');
    } finally {
      setCheckingId(null);
    }
  };

  const handleSaveEdit = async (ticketId: string) => {
    if (!currentUser || isViewer) return;
    await api.updateTicket(ticketId, {
      titulo: editTitle,
      descripcion: editDesc,
      userId: currentUser.id,
    });
    setEditingId(null);
    await onRefresh();
  };

  const handleDiscard = async (ticketId: string) => {
    if (isViewer) return;
    await api.deleteTicket(ticketId);
    if (duplicateWarning?.ticketId === ticketId) setDuplicateWarning(null);
    await onRefresh();
  };

  const readTxtFile = (file: File) => {
    if (!file.name.endsWith('.txt') && file.type !== 'text/plain') {
      setError('Solo se permiten archivos .txt');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = typeof ev.target?.result === 'string' ? ev.target.result : '';
      setRawText(content);
      setFileName(file.name);
    };
    reader.readAsText(file);
  };

  return (
    <aside
      className={`fixed right-0 top-0 h-full z-40 w-96 border-l border-zinc-800 bg-zinc-900/95 backdrop-blur-md shadow-2xl flex flex-col transition-transform duration-300 ${
        isOpen ? 'translate-x-0' : 'translate-x-full'
      }`}
    >
      <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-indigo-400" />
          <h2 className="font-semibold text-sm text-zinc-100">Copiloto de Contexto (IA)</h2>
        </div>
        <button
          onClick={onClose}
          title="Cerrar Copiloto IA"
          className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
        >
          <PanelRightClose className="w-4 h-4" />
        </button>
      </div>

      {/* Destilador de Chat */}
      <div className="p-4 border-b border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Importar Reunión / Hilo de Chat
          </label>
          {!isViewer && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300"
            >
              <Upload className="w-3 h-3" />
              Subir .txt
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,text/plain"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) readTxtFile(f);
              e.target.value = '';
            }}
          />
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!isViewer) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (isViewer) return;
            const f = e.dataTransfer.files?.[0];
            if (f) readTxtFile(f);
          }}
          className={`relative rounded-lg transition-colors ${
            isDragging ? 'border-2 border-dashed border-indigo-500 bg-indigo-500/10' : ''
          }`}
        >
          {isDragging ? (
            <div className="h-24 flex items-center justify-center p-3 text-center text-xs text-indigo-300 font-medium">
              Suelta aquí tu archivo .txt (transcripción o chat exportado)
            </div>
          ) : (
            <textarea
              rows={4}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (fileName) setFileName(null);
              }}
              disabled={isViewer}
              title={isViewer ? 'Modo solo lectura' : undefined}
              placeholder="Pega aquí la minuta, hilo de Discord/Slack o arrastra un archivo .txt..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-xs text-zinc-200 resize-none focus:outline-none focus:border-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
            />
          )}
        </div>

        {fileName && (
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-300">
            <span className="inline-flex items-center gap-1.5 truncate">
              <FileText className="w-3.5 h-3.5 shrink-0" />
              📄 {fileName}
            </span>
            <button
              type="button"
              onClick={() => {
                setFileName(null);
                setRawText('');
              }}
              className="text-zinc-400 hover:text-white ml-2"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <button
          onClick={handleExtract}
          disabled={isViewer || extracting || !rawText.trim()}
          title={isViewer ? 'Modo solo lectura' : 'Extraer tareas como borradores'}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {extracting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          {extracting ? 'Destilando tareas...' : 'Destilar con IA'}
        </button>
        {error && <p className="text-[11px] text-red-400">{error}</p>}
      </div>

      {/* Bandeja de Borradores Human-in-the-Loop */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Borradores IA ({draftTickets.length})
          </span>
        </div>

        {draftTickets.length === 0 ? (
          <p className="text-xs text-zinc-500 text-center py-8">
            No hay borradores pendientes de revisión humana.
          </p>
        ) : (
          draftTickets.map((draft) => {
            const isEditing = editingId === draft.id;
            const hasWarning = duplicateWarning?.ticketId === draft.id;
            const isChecking = checkingId === draft.id;

            return (
              <div
                key={draft.id}
                className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 space-y-2.5"
              >
                {isEditing ? (
                  <div className="space-y-2">
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-100"
                    />
                    <textarea
                      rows={2}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-200"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => setEditingId(null)}
                        className="px-2 py-1 rounded text-[11px] text-zinc-400 hover:bg-zinc-800"
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={() => handleSaveEdit(draft.id)}
                        className="px-2 py-1 rounded text-[11px] bg-indigo-600 text-white"
                      >
                        Guardar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <span className="text-[10px] font-semibold uppercase text-indigo-400">
                        DRAFT_AI • {draft.prioridad}
                      </span>
                      <h4 className="text-xs font-medium text-zinc-100 mt-0.5">{draft.titulo}</h4>
                      {draft.descripcion && (
                        <p className="text-[11px] text-zinc-400 mt-1">{draft.descripcion}</p>
                      )}
                    </div>

                    {hasWarning && duplicateWarning && (
                      <div className="p-2.5 rounded bg-amber-500/10 border border-amber-500/40 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-amber-300 text-[11px] font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>Duplicidad {duplicateWarning.result.similitud}%</span>
                        </div>
                        <p className="text-[11px] text-amber-200/90">
                          {duplicateWarning.result.razon}
                        </p>
                        {duplicateWarning.result.notebook_relacionado && (
                          <p className="text-[10px] text-amber-300/80">
                            Ref: {duplicateWarning.result.notebook_relacionado}
                          </p>
                        )}
                        <div className="flex gap-1.5 pt-1">
                          <button
                            onClick={() => setDuplicateWarning(null)}
                            className="px-2 py-1 rounded text-[10px] bg-zinc-800 text-zinc-200"
                          >
                            Cancelar
                          </button>
                          <button
                            onClick={() => handleApprove(draft, true)}
                            className="px-2 py-1 rounded text-[10px] bg-amber-600 text-white font-medium"
                          >
                            Aprobar igual
                          </button>
                        </div>
                      </div>
                    )}

                    {!hasWarning && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          onClick={() => handleApprove(draft, false)}
                          disabled={isViewer || isChecking}
                          title={isViewer ? 'Modo solo lectura' : 'Aprobar y mover a TODO'}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded text-[11px] font-medium bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30 border border-emerald-500/30 disabled:opacity-40"
                        >
                          {isChecking ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Check className="w-3 h-3" />
                          )}
                          Aprobar
                        </button>
                        <button
                          onClick={() => {
                            setEditingId(draft.id);
                            setEditTitle(draft.titulo);
                            setEditDesc(draft.descripcion);
                          }}
                          disabled={isViewer}
                          title={isViewer ? 'Modo solo lectura' : 'Editar borrador'}
                          className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 disabled:opacity-40"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleDiscard(draft.id)}
                          disabled={isViewer}
                          title={isViewer ? 'Modo solo lectura' : 'Descartar borrador'}
                          className="p-1.5 rounded bg-zinc-800 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 disabled:opacity-40"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
