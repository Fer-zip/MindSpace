import { Router, Request, Response } from 'express';
import { supabase } from '../config/db';
import { generateNotebookSummary } from '../config/ai';

const router = Router();

const PINNED_TITLE = '📌 [[Recursos-y-Accesos]]';
const PINNED_CONTENT = `<h1>Recursos y Accesos del Equipo</h1>
<p>Documento anclado con los enlaces clave del proyecto.</p>
<table class="w-full my-3 border-collapse border border-zinc-700 text-xs">
  <thead>
    <tr class="bg-zinc-900">
      <th class="border border-zinc-700 p-2 text-left text-zinc-200">Recurso</th>
      <th class="border border-zinc-700 p-2 text-left text-zinc-200">Enlace / Referencia</th>
      <th class="border border-zinc-700 p-2 text-left text-zinc-200">Notas</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td class="border border-zinc-700 p-2 text-zinc-300">Repositorio GitHub</td>
      <td class="border border-zinc-700 p-2 text-indigo-400">https://github.com/org/mindspace-app</td>
      <td class="border border-zinc-700 p-2 text-zinc-400">Rama principal: main</td>
    </tr>
    <tr>
      <td class="border border-zinc-700 p-2 text-zinc-300">Diseño UI en Figma</td>
      <td class="border border-zinc-700 p-2 text-indigo-400">https://figma.com/file/mindspace-ui</td>
      <td class="border border-zinc-700 p-2 text-zinc-400">Sistema de diseño oscuro</td>
    </tr>
    <tr>
      <td class="border border-zinc-700 p-2 text-zinc-300">Consola Supabase / Cloud</td>
      <td class="border border-zinc-700 p-2 text-indigo-400">https://supabase.com/dashboard</td>
      <td class="border border-zinc-700 p-2 text-zinc-400">PostgreSQL + SQL Editor</td>
    </tr>
    <tr>
      <td class="border border-zinc-700 p-2 text-zinc-300">Guía de Variables .env</td>
      <td class="border border-zinc-700 p-2 text-indigo-400">server/.env.example</td>
      <td class="border border-zinc-700 p-2 text-zinc-400">Requiere SUPABASE_URL y GEMINI_API_KEY</td>
    </tr>
  </tbody>
</table>`;

/**
 * Lista los notebooks de un workspace, asegurando que el notebook fijo exista y aparezca primero.
 */
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const workspaceId = req.query.workspaceId as string;
    if (!workspaceId) {
      res.status(400).json({ error: 'workspaceId es requerido' });
      return;
    }

    const { data, error } = await supabase
      .from('notebooks')
      .select('*')
      .eq('id_workspace', workspaceId)
      .order('ultima_actualizacion', { ascending: false });

    if (error) throw error;

    let list = data ?? [];
    const hasPinned = list.some((n) => n.titulo === PINNED_TITLE);

    if (!hasPinned) {
      const { data: created, error: insertError } = await supabase
        .from('notebooks')
        .insert({
          id_workspace: workspaceId,
          titulo: PINNED_TITLE,
          contenido: PINNED_CONTENT,
          resumen: 'Recursos clave del equipo: GitHub, Figma, Supabase y guía .env.',
        })
        .select()
        .single();

      if (!insertError && created) {
        list = [created, ...list];
      }
    }

    list.sort((a, b) => {
      if (a.titulo === PINNED_TITLE) return -1;
      if (b.titulo === PINNED_TITLE) return 1;
      return 0;
    });

    res.json(list);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al listar notebooks';
    res.status(500).json({ error: msg });
  }
});

/**
 * Crea un nuevo notebook en el workspace.
 */
router.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id_workspace, titulo, contenido, ultimo_editor_id } = req.body as {
      id_workspace: string;
      titulo: string;
      contenido?: string;
      ultimo_editor_id?: string;
    };

    if (!id_workspace || !titulo?.trim()) {
      res.status(400).json({ error: 'id_workspace y titulo son obligatorios' });
      return;
    }

    const bodyContent = contenido ?? `# ${titulo.trim()}\n\nEscribe aquí la documentación técnica...`;

    const { data, error } = await supabase
      .from('notebooks')
      .insert({
        id_workspace,
        titulo: titulo.trim(),
        contenido: bodyContent,
        resumen: '',
        ultimo_editor_id: ultimo_editor_id ?? null,
      })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al crear notebook';
    res.status(500).json({ error: msg });
  }
});

/**
 * Actualiza el contenido de un notebook y regenera su resumen técnico automáticamente.
 */
router.put('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { titulo, contenido, ultimo_editor_id } = req.body as {
      titulo?: string;
      contenido: string;
      ultimo_editor_id?: string;
    };

    const { data: existing, error: fetchError } = await supabase
      .from('notebooks')
      .select('titulo')
      .eq('id', id)
      .single();

    if (fetchError) throw fetchError;

    const finalTitle = titulo?.trim() || existing.titulo;

    const { data, error } = await supabase
      .from('notebooks')
      .update({
        titulo: finalTitle,
        contenido,
        ultimo_editor_id: ultimo_editor_id ?? null,
        ultima_actualizacion: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al actualizar notebook';
    res.status(500).json({ error: msg });
  }
});

/**
 * Genera o actualiza el resumen técnico de un notebook bajo demanda.
 */
router.post('/:id/summarize', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { data: nb, error: fetchError } = await supabase
      .from('notebooks')
      .select('titulo, contenido')
      .eq('id', id)
      .single();

    if (fetchError) throw fetchError;

    const plainText = (nb.contenido ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const resumen = await generateNotebookSummary(nb.titulo, plainText);

    const { data, error } = await supabase
      .from('notebooks')
      .update({ resumen })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al generar resumen';
    res.status(500).json({ error: msg });
  }
});

/**
 * Elimina un notebook.
 */
router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { error } = await supabase.from('notebooks').delete().eq('id', id);
    if (error) throw error;
    res.status(204).send();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al eliminar notebook';
    res.status(500).json({ error: msg });
  }
});

export default router;
