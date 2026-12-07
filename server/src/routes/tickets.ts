import { Router, Request, Response } from 'express';
import { supabase } from '../config/db';
import { TicketPriority, TicketStatus } from '../types';

const router = Router();

/**
 * Lista todos los tickets de un workspace.
 */
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const workspaceId = req.query.workspaceId as string;
    if (!workspaceId) {
      res.status(400).json({ error: 'workspaceId es requerido' });
      return;
    }

    const { data, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('id_workspace', workspaceId)
      .order('fecha_creacion', { ascending: false });

    if (error) throw error;
    res.json(data ?? []);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al listar tickets';
    res.status(500).json({ error: msg });
  }
});

/**
 * Crea un ticket manual (o desde flujo validado) y registra su actividad inicial.
 */
router.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      id_workspace,
      id_notebook,
      titulo,
      descripcion,
      estado,
      prioridad,
      id_asignado,
      userId,
      overrideDuplicate,
      duplicateDetail,
    } = req.body as {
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
    };

    if (!id_workspace || !titulo?.trim() || !userId) {
      res.status(400).json({ error: 'id_workspace, titulo y userId son obligatorios' });
      return;
    }

    const { data: ticket, error } = await supabase
      .from('tickets')
      .insert({
        id_workspace,
        id_notebook: id_notebook ?? null,
        titulo: titulo.trim(),
        descripcion: descripcion?.trim() ?? '',
        estado: estado ?? 'TODO',
        prioridad: prioridad ?? 'MEDIUM',
        id_asignado: id_asignado ?? null,
      })
      .select()
      .single();

    if (error) throw error;

    await supabase.from('actividad_ticket').insert({
      id_ticket: ticket.id,
      id_usuario: userId,
      tipo_accion: overrideDuplicate ? 'DUPLICATE_WARNING_OVERRIDE' : 'CREATED',
      detalle: overrideDuplicate
        ? duplicateDetail ?? 'Ticket creado omitiendo alerta de duplicidad.'
        : 'Ticket creado manualmente.',
    });

    res.status(201).json(ticket);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al crear ticket';
    res.status(500).json({ error: msg });
  }
});

/**
 * Actualiza un ticket (estado, título, descripción, prioridad o asignado) y registra auditoría.
 */
router.patch('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      titulo,
      descripcion,
      estado,
      prioridad,
      id_asignado,
      id_notebook,
      userId,
      overrideDuplicate,
      duplicateDetail,
    } = req.body as {
      titulo?: string;
      descripcion?: string;
      estado?: TicketStatus;
      prioridad?: TicketPriority;
      id_asignado?: string | null;
      id_notebook?: string | null;
      userId: string;
      overrideDuplicate?: boolean;
      duplicateDetail?: string;
    };

    const { data: current, error: fetchError } = await supabase
      .from('tickets')
      .select('estado')
      .eq('id', id)
      .single();

    if (fetchError) throw fetchError;

    const updates: Record<string, unknown> = {
      fecha_actualizacion: new Date().toISOString(),
    };
    if (titulo !== undefined) updates.titulo = titulo.trim();
    if (descripcion !== undefined) updates.descripcion = descripcion.trim();
    if (estado !== undefined) updates.estado = estado;
    if (prioridad !== undefined) updates.prioridad = prioridad;
    if (id_asignado !== undefined) updates.id_asignado = id_asignado;
    if (id_notebook !== undefined) updates.id_notebook = id_notebook;

    const { data: updated, error } = await supabase
      .from('tickets')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    if (userId && estado && estado !== current.estado) {
      const isAiApproval = current.estado === 'DRAFT_AI' && estado === 'TODO';
      await supabase.from('actividad_ticket').insert({
        id_ticket: id,
        id_usuario: userId,
        tipo_accion: isAiApproval ? 'AI_APPROVED' : 'STATUS_CHANGED',
        detalle: isAiApproval
          ? 'Borrador IA aprobado por humano y movido a TODO.'
          : `Estado cambiado de ${current.estado} a ${estado}.`,
      });
    }

    if (userId && overrideDuplicate) {
      await supabase.from('actividad_ticket').insert({
        id_ticket: id,
        id_usuario: userId,
        tipo_accion: 'DUPLICATE_WARNING_OVERRIDE',
        detalle: duplicateDetail ?? 'Aprobado omitiendo alerta de duplicidad.',
      });
    }

    res.json(updated);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al actualizar ticket';
    res.status(500).json({ error: msg });
  }
});

/**
 * Elimina o descarta un ticket (usado para descartar borradores DRAFT_AI).
 */
router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { error } = await supabase.from('tickets').delete().eq('id', id);
    if (error) throw error;
    res.status(204).send();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al eliminar ticket';
    res.status(500).json({ error: msg });
  }
});

/**
 * Obtiene el historial de actividad de un ticket.
 */
router.get('/:id/activity', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('actividad_ticket')
      .select('*')
      .eq('id_ticket', id)
      .order('fecha_creacion', { ascending: false });

    if (error) throw error;
    res.json(data ?? []);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al obtener actividad';
    res.status(500).json({ error: msg });
  }
});

export default router;
