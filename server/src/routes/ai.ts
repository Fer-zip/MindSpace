import { Router, Request, Response } from 'express';
import { supabase } from '../config/db';
import { checkDuplicateTicket, extractTasksFromText } from '../config/ai';

const router = Router();

/**
 * Flujo IA #1 — Destilador de Chat:
 * Extrae tareas de texto crudo y las guarda como borradores (DRAFT_AI) para revisión humana.
 */
router.post('/extract', async (req: Request, res: Response): Promise<void> => {
  try {
    const { rawText, workspaceId, userId, id_notebook } = req.body as {
      rawText: string;
      workspaceId: string;
      userId: string;
      id_notebook?: string | null;
    };

    if (!rawText?.trim() || !workspaceId || !userId) {
      res.status(400).json({ error: 'rawText, workspaceId y userId son obligatorios' });
      return;
    }

    const extracted = await extractTasksFromText(rawText);
    if (extracted.length === 0) {
      res.json([]);
      return;
    }

    const rowsToInsert = extracted.map((task) => ({
      id_workspace: workspaceId,
      id_notebook: id_notebook ?? null,
      titulo: task.titulo,
      descripcion: task.descripcion,
      estado: 'DRAFT_AI',
      prioridad: task.prioridad,
    }));

    const { data: createdDrafts, error } = await supabase
      .from('tickets')
      .insert(rowsToInsert)
      .select();

    if (error) throw error;

    const activityRows = (createdDrafts ?? []).map((ticket) => ({
      id_ticket: ticket.id,
      id_usuario: userId,
      tipo_accion: 'AI_DRAFT_CREATED',
      detalle: 'Borrador generado automáticamente por Copiloto IA desde texto externo.',
    }));

    if (activityRows.length > 0) {
      await supabase.from('actividad_ticket').insert(activityRows);
    }

    res.status(201).json(createdDrafts ?? []);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error en destilador IA';
    res.status(500).json({ error: msg });
  }
});

/**
 * Flujo IA #2 — Validador Anti-Duplicidad:
 * Compara un ticket candidato contra tickets activos (TODO/IN_PROGRESS) y Notebooks del workspace.
 */
router.post('/check-duplicate', async (req: Request, res: Response): Promise<void> => {
  try {
    const { workspaceId, titulo, descripcion } = req.body as {
      workspaceId: string;
      titulo: string;
      descripcion?: string;
    };

    if (!workspaceId || !titulo?.trim()) {
      res.status(400).json({ error: 'workspaceId y titulo son obligatorios' });
      return;
    }

    const [ticketsRes, notebooksRes, membersRes] = await Promise.all([
      supabase
        .from('tickets')
        .select('id, titulo, estado, id_asignado')
        .eq('id_workspace', workspaceId)
        .in('estado', ['TODO', 'IN_PROGRESS']),
      supabase
        .from('notebooks')
        .select('titulo, contenido')
        .eq('id_workspace', workspaceId),
      supabase
        .from('workspace_miembros')
        .select('usuarios(id, nombre)')
        .eq('id_workspace', workspaceId),
    ]);

    if (ticketsRes.error) throw ticketsRes.error;
    if (notebooksRes.error) throw notebooksRes.error;

    const userMap = new Map<string, string>();
    for (const row of membersRes.data ?? []) {
      const u = row.usuarios as unknown as { id: string; nombre: string } | null;
      if (u) userMap.set(u.id, u.nombre);
    }

    const activeTickets = (ticketsRes.data ?? []).map((t) => ({
      id: t.id as string,
      titulo: t.titulo as string,
      estado: t.estado as string,
      asignado: t.id_asignado ? userMap.get(t.id_asignado as string) ?? null : null,
    }));

    const notebooks = (notebooksRes.data ?? []).map((n) => ({
      titulo: n.titulo as string,
      resumen: ((n.contenido as string) ?? '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 300),
    }));

    const result = await checkDuplicateTicket(
      { titulo: titulo.trim(), descripcion: descripcion?.trim() ?? '' },
      activeTickets,
      notebooks
    );

    res.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error en validador anti-duplicidad';
    res.status(500).json({ error: msg });
  }
});

export default router;
