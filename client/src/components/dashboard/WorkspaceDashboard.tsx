import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CheckCircle2,
  FileCheck2,
  LayoutDashboard,
  Pin,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  ActividadTicket,
  Notebook,
  Ticket,
  Workspace,
  WorkspaceMember,
} from '../../types';
import { TicketDetailModal } from '../kanban/TicketDetailModal';

interface WorkspaceDashboardProps {
  workspace: Workspace | null;
  members: WorkspaceMember[];
  notebooks: Notebook[];
  tickets: Ticket[];
  activities: ActividadTicket[];
  currentUser: WorkspaceMember | null;
  onOpenNotebook: (notebookId: string) => void;
  onRefreshTickets: () => Promise<void>;
}

const PRIORITY_ORDER: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

const PRIORITY_BADGE: Record<string, string> = {
  HIGH: 'bg-red-500/15 text-red-400 border-red-500/30',
  MEDIUM: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  LOW: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
};

export const WorkspaceDashboard: React.FC<WorkspaceDashboardProps> = ({
  workspace,
  members,
  notebooks,
  tickets,
  activities,
  currentUser,
  onOpenNotebook,
  onRefreshTickets,
}) => {
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  const nonDraftTickets = tickets.filter((t) => t.estado !== 'DRAFT_AI');
  const activeTickets = tickets.filter(
    (t) => t.estado === 'TODO' || t.estado === 'IN_PROGRESS'
  );
  const doneTickets = tickets.filter((t) => t.estado === 'DONE');
  const draftTickets = tickets.filter((t) => t.estado === 'DRAFT_AI');

  const linkedCount = nonDraftTickets.filter((t) => t.id_notebook !== null).length;
  const orphanCount = nonDraftTickets.length - linkedCount;
  const docHealthPct =
    nonDraftTickets.length > 0 ? Math.round((linkedCount / nonDraftTickets.length) * 100) : 100;

  const pinnedNotebook = notebooks.find((n) => n.titulo === '📌 [[Recursos-y-Accesos]]');

  const urgentTickets = [...activeTickets]
    .sort((a, b) => (PRIORITY_ORDER[a.prioridad] ?? 9) - (PRIORITY_ORDER[b.prioridad] ?? 9))
    .slice(0, 4);

  const recentNotebooks = notebooks
    .filter((n) => n.titulo !== '📌 [[Recursos-y-Accesos]]')
    .sort(
      (a, b) =>
        new Date(b.ultima_actualizacion).getTime() - new Date(a.ultima_actualizacion).getTime()
    )
    .slice(0, 2);

  const aiApprovedCount = activities.filter((a) => a.tipo_accion === 'AI_APPROVED').length;
  const dupOverrideCount = activities.filter(
    (a) => a.tipo_accion === 'DUPLICATE_WARNING_OVERRIDE'
  ).length;

  const maxMemberLoad = Math.max(
    1,
    ...members.map((m) => activeTickets.filter((t) => t.id_asignado === m.id).length)
  );

  const statusCounts = [
    { label: 'Por Hacer', count: tickets.filter((t) => t.estado === 'TODO').length, color: 'bg-zinc-400' },
    { label: 'En Progreso', count: tickets.filter((t) => t.estado === 'IN_PROGRESS').length, color: 'bg-indigo-500' },
    { label: 'Hecho', count: doneTickets.length, color: 'bg-emerald-500' },
    { label: 'Borrador IA', count: draftTickets.length, color: 'bg-amber-500' },
  ];
  const maxStatusCount = Math.max(1, ...statusCounts.map((s) => s.count));

  const getMember = (id: string | null) => members.find((m) => m.id === id);

  return (
    <div className="flex flex-col h-full bg-zinc-950 overflow-y-auto">
      <header className="px-6 py-4 border-b border-zinc-800 bg-zinc-900/40 flex items-center gap-2.5">
        <LayoutDashboard className="w-4 h-4 text-indigo-400" />
        <div>
          <h2 className="font-semibold text-sm text-zinc-100">
            Dashboard — {workspace?.nombre ?? 'Workspace'}
          </h2>
          <p className="text-[11px] text-zinc-400">
            Resumen ejecutivo, salud documental y trazabilidad IA
          </p>
        </div>
      </header>

      <div className="p-6 space-y-6">
        {/* Fila Superior de KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* KPI 1: Miembros */}
          <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Miembros del Equipo</span>
              <Users className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-2xl font-bold text-zinc-100">{members.length}</div>
            <div className="flex flex-wrap gap-1.5">
              {members.map((m) => (
                <span
                  key={m.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-zinc-950 border border-zinc-800 text-zinc-300"
                >
                  <span
                    style={{ backgroundColor: m.color_avatar }}
                    className="w-2 h-2 rounded-full"
                  />
                  {m.nombre} ({m.rol})
                </span>
              ))}
            </div>
          </div>

          {/* KPI 2: Avance de Tareas */}
          <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Avance de Tareas</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-zinc-100">{doneTickets.length}</span>
              <span className="text-xs text-zinc-400">
                completadas / {activeTickets.length} activas
              </span>
            </div>
            <p className="text-[11px] text-amber-400/90">
              {draftTickets.length} borradores IA pendientes
            </p>
          </div>

          {/* KPI 3: Salud Documental */}
          <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Salud Documental</span>
              <FileCheck2 className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-2xl font-bold text-zinc-100">{docHealthPct}%</div>
            <p className="text-[11px] text-zinc-400">
              {linkedCount} con Notebook • {orphanCount} sin doc
            </p>
          </div>

          {/* KPI 4: Acceso Directo a Recursos */}
          <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Recursos del Equipo</span>
              <Pin className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-xs text-zinc-300">
              Enlaces clave, repositorios y accesos del proyecto.
            </p>
            <button
              onClick={() => pinnedNotebook && onOpenNotebook(pinnedNotebook.id)}
              disabled={!pinnedNotebook}
              className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-40"
            >
              📌 Ver [[Recursos-y-Accesos]]
            </button>
          </div>
        </div>

        {/* Sección Central (2 columnas) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Tareas Más Urgentes */}
          <section className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Tareas Más Urgentes (Máx. 4)
            </h3>
            {urgentTickets.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4">No hay tareas activas pendientes.</p>
            ) : (
              <div className="space-y-2.5">
                {urgentTickets.map((t) => {
                  const assignee = getMember(t.id_asignado);
                  return (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTicket(t)}
                      className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-indigo-500/50 cursor-pointer transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-medium text-zinc-100 truncate">{t.titulo}</p>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded border ${PRIORITY_BADGE[t.prioridad]}`}
                          >
                            {t.prioridad}
                          </span>
                          {t.id_notebook === null && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/25">
                              ⚠️ Sin doc
                            </span>
                          )}
                        </div>
                      </div>
                      {assignee && (
                        <div
                          title={assignee.nombre}
                          style={{ backgroundColor: assignee.color_avatar }}
                          className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[11px] font-bold text-white"
                        >
                          {assignee.nombre.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Últimos Notebooks Editados */}
          <section className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Últimos Notebooks Editados (Máx. 2)
            </h3>
            {recentNotebooks.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4">No hay otros Notebooks aún.</p>
            ) : (
              <div className="space-y-2.5">
                {recentNotebooks.map((nb) => {
                  const editor = getMember(nb.ultimo_editor_id);
                  return (
                    <div
                      key={nb.id}
                      onClick={() => onOpenNotebook(nb.id)}
                      className="p-3.5 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-indigo-500/50 cursor-pointer transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-semibold text-indigo-300">
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>{nb.titulo}</span>
                        </div>
                        <span className="text-[10px] text-zinc-500">
                          {new Date(nb.ultima_actualizacion).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        Último editor: <strong className="text-zinc-200">{editor?.nombre ?? 'Equipo'}</strong>
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Sección Inferior — Estadísticas del Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Carga de Trabajo por Miembro */}
          <section className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <BarChart3 className="w-3.5 h-3.5 text-indigo-400" />
              <span>Carga de Trabajo por Miembro (Activos)</span>
            </div>
            <div className="space-y-2.5 pt-1">
              {members.map((m) => {
                const count = activeTickets.filter((t) => t.id_asignado === m.id).length;
                const pct = Math.round((count / maxMemberLoad) * 100);
                return (
                  <div key={m.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-300">{m.nombre}</span>
                      <span className="text-zinc-400 font-medium">{count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-950 overflow-hidden">
                      <div
                        style={{ width: `${pct}%`, backgroundColor: m.color_avatar }}
                        className="h-full rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Distribución y Trazabilidad IA */}
          <section className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              <span>Distribución y Trazabilidad IA</span>
            </div>
            <div className="space-y-2 pt-1">
              {statusCounts.map((s) => {
                const pct = Math.round((s.count / maxStatusCount) * 100);
                return (
                  <div key={s.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-300">{s.label}</span>
                      <span className="text-zinc-400 font-medium">{s.count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-950 overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full ${s.color} transition-all duration-300`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="pt-2 border-t border-zinc-800 flex items-center gap-4 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <Sparkles className="w-3 h-3" /> {aiApprovedCount} aprobados desde IA
              </span>
              <span className="text-amber-400">
                {dupOverrideCount} alertas de duplicidad gestionadas
              </span>
            </div>
          </section>
        </div>
      </div>

      {selectedTicket && (
        <TicketDetailModal
          ticket={selectedTicket}
          members={members}
          notebooks={notebooks}
          currentUser={currentUser}
          onClose={() => setSelectedTicket(null)}
          onUpdated={onRefreshTickets}
          onOpenNotebook={onOpenNotebook}
        />
      )}
    </div>
  );
};
