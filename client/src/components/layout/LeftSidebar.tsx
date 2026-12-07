import React from 'react';
import {
  BookOpen,
  Edit3,
  Kanban,
  LayoutDashboard,
  PanelLeftClose,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { Notebook, Workspace, WorkspaceMember } from '../../types';

interface LeftSidebarProps {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  onSelectWorkspace: (id: string) => void;
  onCreateWorkspace: () => void;
  onRenameWorkspace: () => void;
  onDeleteWorkspace: () => void;
  members: WorkspaceMember[];
  currentUser: WorkspaceMember | null;
  onSelectUser: (user: WorkspaceMember) => void;
  onAddMember: () => void;
  notebooks: Notebook[];
  activeView: 'dashboard' | 'kanban' | 'notebook';
  activeNotebookId: string | null;
  onSelectDashboard: () => void;
  onSelectKanban: () => void;
  onSelectNotebook: (id: string) => void;
  onCreateNotebook: () => void;
  onRenameNotebook: (nb: Notebook) => void;
  onDeleteNotebook: (nb: Notebook) => void;
  onCollapse: () => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  workspaces,
  activeWorkspaceId,
  onSelectWorkspace,
  onCreateWorkspace,
  onRenameWorkspace,
  onDeleteWorkspace,
  members,
  currentUser,
  onSelectUser,
  onAddMember,
  notebooks,
  activeView,
  activeNotebookId,
  onSelectDashboard,
  onSelectKanban,
  onSelectNotebook,
  onCreateNotebook,
  onRenameNotebook,
  onDeleteNotebook,
  onCollapse,
}) => {
  const isViewer = currentUser?.rol === 'VIEWER';

  return (
    <aside className="w-72 shrink-0 border-r border-zinc-800 bg-zinc-900/70 flex flex-col h-full">
      {/* Brand */}
      <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="font-semibold text-sm tracking-tight text-zinc-100">MindSpace</h1>
            <p className="text-[11px] text-zinc-400">Memoria Técnica & Gestión</p>
          </div>
        </div>
        <button
          onClick={onCollapse}
          title="Ocultar panel izquierdo"
          className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* Workspace & Demo Session Selectors */}
      <div className="p-3 space-y-3 border-b border-zinc-800">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Workspace
            </label>
            {!isViewer && (
              <div className="flex items-center gap-1">
                <button
                  onClick={onCreateWorkspace}
                  title="Crear Workspace"
                  className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100"
                >
                  <Plus className="w-3 h-3" />
                </button>
                <button
                  onClick={onRenameWorkspace}
                  title="Renombrar Workspace"
                  className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100"
                >
                  <Edit3 className="w-3 h-3" />
                </button>
                {workspaces.length > 1 && (
                  <button
                    onClick={onDeleteWorkspace}
                    title="Eliminar Workspace"
                    className="p-1 rounded hover:bg-red-500/20 text-zinc-400 hover:text-red-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>
          <select
            value={activeWorkspaceId}
            onChange={(e) => onSelectWorkspace(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 flex items-center gap-1">
              <UserCheck className="w-3 h-3 text-indigo-400" />
              Ver como (Modo Demo)
            </label>
            {currentUser?.rol === 'ADMIN' && (
              <button
                onClick={onAddMember}
                title="Añadir miembro al workspace"
                className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
              >
                + Añadir
              </button>
            )}
          </div>
          <select
            value={currentUser?.id ?? ''}
            onChange={(e) => {
              const found = members.find((m) => m.id === e.target.value);
              if (found) onSelectUser(found);
            }}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre} [{m.rol}]
              </option>
            ))}
          </select>
          {isViewer && (
            <p className="mt-1.5 text-[11px] text-amber-400/90 flex items-center gap-1">
              <Shield className="w-3 h-3" /> Modo solo lectura activo
            </p>
          )}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        <div>
          <button
            onClick={onSelectDashboard}
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors text-left ${
              activeView === 'dashboard'
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                : 'text-zinc-300 hover:bg-zinc-800/70'
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
            <span>Dashboard</span>
          </button>
        </div>

        <div>
          <div className="flex items-center justify-between px-1 mb-1.5">
            <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Documentación (Notebooks)
            </span>
          </div>
          <div className="space-y-1">
            {notebooks.map((nb) => {
              const isActive = activeView === 'notebook' && activeNotebookId === nb.id;
              return (
                <div
                  key={nb.id}
                  className={`group flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                    isActive
                      ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-zinc-300 hover:bg-zinc-800/70'
                  }`}
                >
                  <button
                    onClick={() => onSelectNotebook(nb.id)}
                    className="flex items-center gap-2 flex-1 min-w-0 text-left"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                    <span className="truncate">{nb.titulo}</span>
                  </button>
                  {!isViewer && (
                    <div className="hidden group-hover:flex items-center gap-0.5 ml-1 shrink-0">
                      <button
                        onClick={() => onRenameNotebook(nb)}
                        title="Renombrar Notebook"
                        className="p-1 rounded hover:bg-zinc-700 text-zinc-400 hover:text-zinc-100"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      {nb.titulo !== '📌 [[Recursos-y-Accesos]]' && (
                        <button
                          onClick={() => onDeleteNotebook(nb)}
                          title="Eliminar Notebook"
                          className="p-1 rounded hover:bg-red-500/20 text-zinc-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 px-1 block mb-1.5">
            Gestión (Tableros)
          </span>
          <button
            onClick={onSelectKanban}
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors text-left ${
              activeView === 'kanban'
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                : 'text-zinc-300 hover:bg-zinc-800/70'
            }`}
          >
            <Kanban className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
            <span>Tablero de Tareas</span>
          </button>
        </div>
      </div>

      {/* Footer Action */}
      <div className="p-3 border-t border-zinc-800">
        <button
          onClick={onCreateNotebook}
          disabled={isViewer}
          title={isViewer ? 'Modo solo lectura' : 'Crear nuevo Notebook'}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Añadir Notebook
        </button>
      </div>
    </aside>
  );
};
