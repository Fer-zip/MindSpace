import { Router, Request, Response } from 'express';
import { supabase } from '../config/db';

const router = Router();

/**
 * Lista todos los workspaces disponibles.
 */
router.get('/', async (_req: Request, res: Response): Promise<void> => {
  try {
    const { data, error } = await supabase
      .from('workspaces')
      .select('*')
      .order('fecha_creacion', { ascending: true });

    if (error) throw error;
    res.json(data ?? []);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al obtener workspaces';
    res.status(500).json({ error: msg });
  }
});

/**
 * Crea un nuevo workspace y asigna al usuario creador como ADMIN.
 */
router.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const { nombre, descripcion, creatorId } = req.body as {
      nombre: string;
      descripcion?: string;
      creatorId?: string;
    };

    if (!nombre?.trim()) {
      res.status(400).json({ error: 'El nombre del workspace es obligatorio' });
      return;
    }

    const { data: workspace, error: wsError } = await supabase
      .from('workspaces')
      .insert({ nombre: nombre.trim(), descripcion: descripcion?.trim() ?? null })
      .select()
      .single();

    if (wsError) throw wsError;

    if (creatorId) {
      const { error: memberError } = await supabase.from('workspace_miembros').insert({
        id_workspace: workspace.id,
        id_usuario: creatorId,
        rol: 'ADMIN',
      });
      if (memberError) throw memberError;
    }

    res.status(201).json(workspace);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al crear workspace';
    res.status(500).json({ error: msg });
  }
});

/**
 * Lista los miembros de un workspace con su rol y datos de usuario.
 */
router.get('/:id/members', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('workspace_miembros')
      .select('rol, usuarios(id, nombre, email, color_avatar)')
      .eq('id_workspace', id);

    if (error) throw error;

    const members = (data ?? []).map((row: Record<string, unknown>) => {
      const user = row.usuarios as Record<string, unknown>;
      return {
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        color_avatar: user.color_avatar,
        rol: row.rol,
      };
    });

    res.json(members);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al obtener miembros';
    res.status(500).json({ error: msg });
  }
});

/**
 * Lista los usuarios registrados que aún no pertenecen al workspace.
 */
router.get('/:id/available-users', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const [usersRes, membersRes] = await Promise.all([
      supabase.from('usuarios').select('id, nombre, email, color_avatar'),
      supabase.from('workspace_miembros').select('id_usuario').eq('id_workspace', id),
    ]);

    if (usersRes.error) throw usersRes.error;
    if (membersRes.error) throw membersRes.error;

    const existingIds = new Set((membersRes.data ?? []).map((m) => m.id_usuario as string));
    const available = (usersRes.data ?? []).filter((u) => !existingIds.has(u.id as string));
    res.json(available);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al obtener usuarios disponibles';
    res.status(500).json({ error: msg });
  }
});

/**
 * Añade un usuario existente al workspace con rol MEMBER o VIEWER.
 */
router.post('/:id/members', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { id_usuario, rol } = req.body as {
      id_usuario: string;
      rol: 'MEMBER' | 'VIEWER';
    };

    if (!id_usuario || (rol !== 'MEMBER' && rol !== 'VIEWER')) {
      res.status(400).json({ error: 'id_usuario y rol válido (MEMBER o VIEWER) son requeridos' });
      return;
    }

    const { data, error } = await supabase
      .from('workspace_miembros')
      .insert({ id_workspace: id, id_usuario, rol })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al añadir miembro';
    res.status(500).json({ error: msg });
  }
});

/**
 * Renombra o actualiza un workspace.
 */
router.patch('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { nombre } = req.body as { nombre: string };
    if (!nombre?.trim()) {
      res.status(400).json({ error: 'El nombre es obligatorio' });
      return;
    }
    const { data, error } = await supabase
      .from('workspaces')
      .update({ nombre: nombre.trim() })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    res.json(data);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al renombrar workspace';
    res.status(500).json({ error: msg });
  }
});

/**
 * Elimina un workspace.
 */
router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { error } = await supabase.from('workspaces').delete().eq('id', id);
    if (error) throw error;
    res.status(204).send();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al eliminar workspace';
    res.status(500).json({ error: msg });
  }
});

/**
 * Lista la actividad de tickets de un workspace.
 */
router.get('/:id/activity', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { data: tickets, error: tErr } = await supabase
      .from('tickets')
      .select('id')
      .eq('id_workspace', id);

    if (tErr) throw tErr;
    const ticketIds = (tickets ?? []).map((t) => t.id as string);
    if (ticketIds.length === 0) {
      res.json([]);
      return;
    }

    const { data, error } = await supabase
      .from('actividad_ticket')
      .select('*')
      .in('id_ticket', ticketIds)
      .order('fecha_creacion', { ascending: false });

    if (error) throw error;
    res.json(data ?? []);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al obtener actividad del workspace';
    res.status(500).json({ error: msg });
  }
});

export default router;
