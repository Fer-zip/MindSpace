import React, { useCallback, useEffect, useState } from 'react';
import { Bot, Loader2, PanelLeftOpen } from 'lucide-react';
import {
  ActividadTicket,
  Notebook,
  Ticket,
  TicketStatus,
  Workspace,
  WorkspaceMember,
} from './types';
import { api } from './services/api';
import { socket } from './services/socket';
import { LeftSidebar } from './components/layout/LeftSidebar';
import { RightCopilot } from './components/layout/RightCopilot';
import { NamePromptModal } from './components/layout/NamePromptModal';
import { AddMemberModal } from './components/layout/AddMemberModal';
import { NotebookEditor } from './components/notebooks/NotebookEditor';
import { CreateNotebookModal } from './components/notebooks/CreateNotebookModal';
import { KanbanBoard } from './components/kanban/KanbanBoard';
import { WorkspaceDashboard } from './components/dashboard/WorkspaceDashboard';

export const App: React.FC = () => {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('');
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [currentUser, setCurrentUser] = useState<WorkspaceMember | null>(null);
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [activities, setActivities] = useState<ActividadTicket[]>([]);
  const [activeView, setActiveView] = useState<'dashboard' | 'kanban' | 'notebook'>('dashboard');
  const [activeNotebookId, setActiveNotebookId] = useState<string | null>(null);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [showCreateNotebook, setShowCreateNotebook] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [modalAction, setModalAction] = useState<
    | { type: 'create-ws' }
    | { type: 'rename-ws' }
    | { type: 'delete-ws' }
    | { type: 'rename-nb'; nb: Notebook }
    | { type: 'delete-nb'; nb: Notebook }
    | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspaceData = useCallback(async (wsId: string) => {
    const [mems, nbs, tks, acts] = await Promise.all([
      api.getMembers(wsId),
      api.getNotebooks(wsId),
      api.getTickets(wsId),
      api.getWorkspaceActivity(wsId),
    ]);
    setMembers(mems);
    setCurrentUser((prev) => mems.find((m) => m.id === prev?.id) ?? mems[0] ?? null);
    setNotebooks(nbs);
    setTickets(tks);
    setActivities(acts);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const wsList = await api.getWorkspaces();
        setWorkspaces(wsList);
        if (wsList.length > 0) {
          setActiveWorkspaceId(wsList[0].id);
          await loadWorkspaceData(wsList[0].id);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Error al conectar con el servidor');
      } finally {
        setLoading(false);
      }
    })();
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    socket.emit('workspace:join', { workspaceId: activeWorkspaceId });

    const handleKanbanUpdated = () => {
      api.getTickets(activeWorkspaceId).then(setTickets).catch(() => {});
    };

    socket.on('kanban:updated', handleKanbanUpdated);
    return () => {
      socket.off('kanban:updated', handleKanbanUpdated);
    };
  }, [activeWorkspaceId]);

  const handleSelectWorkspace = async (id: string) => {
    setActiveWorkspaceId(id);
    setActiveView('dashboard');
    setActiveNotebookId(null);
    await loadWorkspaceData(id);
  };

  const handleSaveNotebook = async (id: string, contenido: string) => {
    if (!currentUser) return;
    const updated = await api.updateNotebook(id, {
      contenido,
      ultimo_editor_id: currentUser.id,
    });
    setNotebooks((prev) => prev.map((n) => (n.id === id ? updated : n)));
  };

  const handleCreateNotebook = async (titulo: string, contenido?: string) => {
    if (!activeWorkspaceId || !currentUser || currentUser.rol === 'VIEWER') return;
    const created = await api.createNotebook({
      id_workspace: activeWorkspaceId,
      titulo,
      contenido,
      ultimo_editor_id: currentUser.id,
    });
    setNotebooks((prev) => [created, ...prev]);
    setActiveNotebookId(created.id);
    setActiveView('notebook');
  };

  const handleMoveTicket = async (ticketId: string, nextStatus: TicketStatus) => {
    if (!currentUser || currentUser.rol === 'VIEWER') return;
    await api.updateTicket(ticketId, { estado: nextStatus, userId: currentUser.id });
    const updatedTickets = await api.getTickets(activeWorkspaceId);
    setTickets(updatedTickets);
    socket.emit('kanban:sync', { workspaceId: activeWorkspaceId });
  };

  const refreshTickets = async () => {
    if (!activeWorkspaceId) return;
    const updatedTickets = await api.getTickets(activeWorkspaceId);
    setTickets(updatedTickets);
    socket.emit('kanban:sync', { workspaceId: activeWorkspaceId });
  };

  if (loading) {
    return (
      <div className="h-screen w-screen bg-zinc-950 flex items-center justify-center text-zinc-400 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
        <span className="text-sm">Cargando MindSpace...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-screen w-screen bg-zinc-950 flex items-center justify-center p-6">
        <div className="max-w-md p-5 rounded-xl bg-zinc-900 border border-red-500/30 text-center space-y-2">
          <p className="text-sm font-semibold text-red-400">Error de conexión</p>
          <p className="text-xs text-zinc-400">{error}</p>
        </div>
      </div>
    );
  }

  const activeNotebook = notebooks.find((n) => n.id === activeNotebookId) ?? null;
  const draftTickets = tickets.filter((t) => t.estado === 'DRAFT_AI');

  return (
    <div className="h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-100 flex relative">
      {!leftCollapsed ? (
        <LeftSidebar
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspaceId}
          onSelectWorkspace={handleSelectWorkspace}
          onCreateWorkspace={() => setModalAction({ type: 'create-ws' })}
          onRenameWorkspace={() => setModalAction({ type: 'rename-ws' })}
          onDeleteWorkspace={() => setModalAction({ type: 'delete-ws' })}
          members={members}
          currentUser={currentUser}
          onSelectUser={setCurrentUser}
          onAddMember={() => setShowAddMember(true)}
          notebooks={notebooks}
          activeView={activeView}
          activeNotebookId={activeNotebookId}
          onSelectDashboard={() => setActiveView('dashboard')}
          onSelectKanban={() => setActiveView('kanban')}
          onSelectNotebook={(id) => {
            setActiveNotebookId(id);
            setActiveView('notebook');
          }}
          onCreateNotebook={() => setShowCreateNotebook(true)}
          onRenameNotebook={(nb) => setModalAction({ type: 'rename-nb', nb })}
          onDeleteNotebook={(nb) => setModalAction({ type: 'delete-nb', nb })}
          onCollapse={() => setLeftCollapsed(true)}
        />
      ) : (
        <button
          onClick={() => setLeftCollapsed(false)}
          title="Mostrar panel izquierdo"
          className="fixed left-3 top-3 z-30 p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800 shadow-lg"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>
      )}

      <main className="flex-1 min-w-0 h-full">
        {activeView === 'dashboard' ? (
          <WorkspaceDashboard
            workspace={workspaces.find((w) => w.id === activeWorkspaceId) ?? null}
            members={members}
            notebooks={notebooks}
            tickets={tickets}
            activities={activities}
            currentUser={currentUser}
            onOpenNotebook={(id) => {
              setActiveNotebookId(id);
              setActiveView('notebook');
            }}
            onRefreshTickets={refreshTickets}
          />
        ) : activeView === 'notebook' && activeNotebook ? (
          <NotebookEditor
            notebook={activeNotebook}
            currentUser={currentUser}
            rightCollapsed={!copilotOpen}
            onSave={handleSaveNotebook}
            onTasksExtracted={async () => {
              await refreshTickets();
              setCopilotOpen(true);
            }}
          />
        ) : (
          <KanbanBoard
            workspaceId={activeWorkspaceId}
            tickets={tickets}
            members={members}
            notebooks={notebooks}
            currentUser={currentUser}
            onMoveTicket={handleMoveTicket}
            onRefresh={refreshTickets}
            onOpenNotebook={(id) => {
              setActiveNotebookId(id);
              setActiveView('notebook');
            }}
          />
        )}
      </main>

      {!copilotOpen && (
        <button
          onClick={() => setCopilotOpen(true)}
          title="Abrir Copiloto de Contexto (IA)"
          className="fixed right-4 bottom-4 z-30 inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-2xl shadow-indigo-500/30 transition-all"
        >
          <Bot className="w-4 h-4" />
          <span>Copiloto IA</span>
          {draftTickets.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-zinc-950 text-[10px] font-bold">
              {draftTickets.length}
            </span>
          )}
        </button>
      )}

      <RightCopilot
        workspaceId={activeWorkspaceId}
        currentUser={currentUser}
        draftTickets={draftTickets}
        isOpen={copilotOpen}
        onRefresh={refreshTickets}
        onClose={() => setCopilotOpen(false)}
      />

      {showCreateNotebook && (
        <CreateNotebookModal
          onClose={() => setShowCreateNotebook(false)}
          onCreate={handleCreateNotebook}
        />
      )}

      {showAddMember && (
        <AddMemberModal
          workspaceId={activeWorkspaceId}
          onClose={() => setShowAddMember(false)}
          onAdded={async () => {
            const mems = await api.getMembers(activeWorkspaceId);
            setMembers(mems);
          }}
        />
      )}

      {modalAction?.type === 'create-ws' && (
        <NamePromptModal
          title="Crear Nuevo Workspace"
          label="Nombre del Workspace"
          confirmText="Crear"
          onClose={() => setModalAction(null)}
          onConfirm={async (nombre) => {
            const created = await api.createWorkspace({ nombre, creatorId: currentUser?.id });
            setWorkspaces((prev) => [...prev, created]);
            await handleSelectWorkspace(created.id);
          }}
        />
      )}

      {modalAction?.type === 'rename-ws' && (
        <NamePromptModal
          title="Renombrar Workspace"
          label="Nuevo nombre"
          initialValue={workspaces.find((w) => w.id === activeWorkspaceId)?.nombre ?? ''}
          onClose={() => setModalAction(null)}
          onConfirm={async (nombre) => {
            const updated = await api.updateWorkspace(activeWorkspaceId, nombre);
            setWorkspaces((prev) => prev.map((w) => (w.id === activeWorkspaceId ? updated : w)));
          }}
        />
      )}

      {modalAction?.type === 'delete-ws' && (
        <NamePromptModal
          title="Eliminar Workspace"
          label=""
          isConfirmOnly
          isDanger
          confirmText="Eliminar"
          message="¿Estás seguro de eliminar este Workspace y todos sus Notebooks y Tickets?"
          onClose={() => setModalAction(null)}
          onConfirm={async () => {
            await api.deleteWorkspace(activeWorkspaceId);
            const remaining = workspaces.filter((w) => w.id !== activeWorkspaceId);
            setWorkspaces(remaining);
            if (remaining.length > 0) await handleSelectWorkspace(remaining[0].id);
          }}
        />
      )}

      {modalAction?.type === 'rename-nb' && (
        <NamePromptModal
          title="Renombrar Notebook"
          label="Nuevo título"
          initialValue={modalAction.nb.titulo}
          onClose={() => setModalAction(null)}
          onConfirm={async (titulo) => {
            const updated = await api.updateNotebook(modalAction.nb.id, {
              titulo,
              contenido: modalAction.nb.contenido,
              ultimo_editor_id: currentUser?.id,
            });
            setNotebooks((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
          }}
        />
      )}

      {modalAction?.type === 'delete-nb' && (
        <NamePromptModal
          title="Eliminar Notebook"
          label=""
          isConfirmOnly
          isDanger
          confirmText="Eliminar"
          message={`¿Estás seguro de eliminar el Notebook "${modalAction.nb.titulo}"?`}
          onClose={() => setModalAction(null)}
          onConfirm={async () => {
            await api.deleteNotebook(modalAction.nb.id);
            setNotebooks((prev) => prev.filter((n) => n.id !== modalAction.nb.id));
            if (activeNotebookId === modalAction.nb.id) {
              setActiveNotebookId(null);
              setActiveView('kanban');
            }
          }}
        />
      )}
    </div>
  );
};

export default App;
