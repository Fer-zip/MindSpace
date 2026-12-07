import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CheckCircle2,
  Code2,
  Download,
  FileText,
  GitBranch,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Lock,
  Printer,
  Sparkles,
  Table,
  Type,
  Underline,
  X,
  Zap,
} from 'lucide-react';
import { Notebook, PresenceUser, WorkspaceMember } from '../../types';
import { socket } from '../../services/socket';
import { api } from '../../services/api';

mermaid.initialize({ startOnLoad: false, theme: 'dark' });

interface NotebookEditorProps {
  notebook: Notebook;
  currentUser: WorkspaceMember | null;
  rightCollapsed?: boolean;
  onSave: (id: string, contenido: string) => Promise<void>;
  onTasksExtracted?: () => Promise<void>;
}

export const NotebookEditor: React.FC<NotebookEditorProps> = ({
  notebook,
  currentUser,
  rightCollapsed = false,
  onSave,
  onTasksExtracted,
}) => {
  const [saving, setSaving] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [extractingTasks, setExtractingTasks] = useState(false);
  const [summaryText, setSummaryText] = useState(notebook.resumen);
  const [showSummaryPopover, setShowSummaryPopover] = useState(false);
  const [presenceUsers, setPresenceUsers] = useState<PresenceUser[]>([]);
  const [typingInfo, setTypingInfo] = useState<{ name: string; color: string } | null>(null);
  const [inTable, setInTable] = useState(false);
  const activeCellRef = useRef<HTMLTableCellElement | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isViewer = currentUser?.rol === 'VIEWER';

  const hydrateInteractiveBlocks = () => {
    if (!editorRef.current) return;

    // Hydrate Mermaid blocks
    const mermaidBlocks = editorRef.current.querySelectorAll('[data-mermaid-block]');
    mermaidBlocks.forEach((block) => {
      const renderBtn = block.querySelector('[data-mermaid-render]') as HTMLButtonElement | null;
      const previewEl = block.querySelector('[data-mermaid-preview]') as HTMLDivElement | null;
      const codeEl = block.querySelector('[data-mermaid-code]') as HTMLTextAreaElement | null;
      if (!renderBtn || !previewEl || !codeEl) return;

      const renderDiagram = async () => {
        try {
          const id = `mmd-${Math.random().toString(36).slice(2, 9)}`;
          const { svg } = await mermaid.render(id, codeEl.value.trim() || 'graph TD; A-->B;');
          previewEl.innerHTML = svg;
        } catch {
          previewEl.innerHTML =
            '<p class="text-xs text-red-400">Error de sintaxis en diagrama Mermaid</p>';
        }
      };

      renderBtn.onclick = () => {
        void renderDiagram();
        triggerSave();
      };
      if (!previewEl.innerHTML.trim()) {
        void renderDiagram();
      }
    });

    // Hydrate Code copy buttons
    const copyBtns = editorRef.current.querySelectorAll('[data-code-copy]');
    copyBtns.forEach((btn) => {
      (btn as HTMLButtonElement).onclick = () => {
        const wrapper = btn.closest('[data-code-block]');
        const pre = wrapper?.querySelector('pre');
        if (pre) {
          void navigator.clipboard.writeText(pre.innerText);
          btn.textContent = '¡Copiado!';
          setTimeout(() => {
            btn.textContent = 'Copiar';
          }, 1500);
        }
      };
    });
  };

  useEffect(() => {
    setSummaryText(notebook.resumen);
    setShowSummaryPopover(false);
  }, [notebook.id, notebook.resumen]);

  const handleSummarizeOnDemand = async () => {
    setShowSummaryPopover(true);
    setSummarizing(true);
    try {
      const updated = await api.summarizeNotebook(notebook.id);
      setSummaryText(updated.resumen);
    } finally {
      setSummarizing(false);
    }
  };

  const handleExtractTasksFromNotebook = async () => {
    if (!currentUser || isViewer) return;
    const cleanText = editorRef.current?.innerText?.trim() ?? '';
    if (!cleanText) return;
    setExtractingTasks(true);
    try {
      await api.extractTasksWithAI({
        rawText: `${notebook.titulo}\n\n${cleanText}`,
        workspaceId: notebook.id_workspace,
        userId: currentUser.id,
        id_notebook: notebook.id,
      });
      if (onTasksExtracted) await onTasksExtracted();
    } finally {
      setExtractingTasks(false);
    }
  };

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== notebook.contenido) {
      editorRef.current.innerHTML = notebook.contenido || '<p><br></p>';
      hydrateInteractiveBlocks();
    }
  }, [notebook.id, notebook.contenido]);

  useEffect(() => {
    if (!currentUser) return;

    socket.emit('notebook:join', {
      notebookId: notebook.id,
      user: {
        id: currentUser.id,
        nombre: currentUser.nombre,
        color_avatar: currentUser.color_avatar,
      },
    });

    const handlePresence = (users: PresenceUser[]) => setPresenceUsers(users);
    const handleTyping = ({
      userName,
      userColor,
      isTyping,
    }: {
      userName: string;
      userColor?: string;
      isTyping: boolean;
    }) => {
      setTypingInfo(isTyping ? { name: userName, color: userColor ?? '#6366f1' } : null);
    };
    const handleSynced = ({ contenido }: { contenido: string }) => {
      if (editorRef.current && editorRef.current.innerHTML !== contenido) {
        editorRef.current.innerHTML = contenido;
        hydrateInteractiveBlocks();
      }
    };

    socket.on('notebook:presence', handlePresence);
    socket.on('notebook:typing', handleTyping);
    socket.on('notebook:synced', handleSynced);

    return () => {
      socket.emit('notebook:leave', { notebookId: notebook.id });
      socket.off('notebook:presence', handlePresence);
      socket.off('notebook:typing', handleTyping);
      socket.off('notebook:synced', handleSynced);
    };
  }, [notebook.id, currentUser]);

  const triggerSave = () => {
    if (isViewer || !currentUser || !editorRef.current) return;
    const html = editorRef.current.innerHTML;

    socket.emit('notebook:typing', {
      notebookId: notebook.id,
      userName: currentUser.nombre,
      userColor: currentUser.color_avatar,
      isTyping: true,
    });
    socket.emit('notebook:update', {
      notebookId: notebook.id,
      contenido: html,
    });

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSaving(true);
      try {
        await onSave(notebook.id, html);
      } finally {
        setSaving(false);
        socket.emit('notebook:typing', {
          notebookId: notebook.id,
          userName: currentUser.nombre,
          userColor: currentUser.color_avatar,
          isTyping: false,
        });
      }
    }, 1500);
  };

  const exec = (command: string, value?: string) => {
    if (isViewer) return;
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    triggerSave();
  };

  const insertHtmlAtCursor = (html: string) => {
    if (isViewer || !editorRef.current) return;
    editorRef.current.focus();
    document.execCommand('insertHTML', false, html);
    hydrateInteractiveBlocks();
    triggerSave();
  };

  const insertCodeBlock = () => {
    insertHtmlAtCursor(`
      <div data-code-block="true" contenteditable="false" class="my-3 rounded-lg border border-zinc-800 bg-zinc-900 overflow-hidden">
        <div class="px-3 py-1.5 bg-zinc-950 border-b border-zinc-800 flex items-center justify-between">
          <select class="bg-zinc-900 text-xs text-zinc-300 border border-zinc-800 rounded px-2 py-0.5 outline-none">
            <option>TypeScript</option>
            <option>JavaScript</option>
            <option>Python</option>
            <option>SQL</option>
            <option>Bash</option>
          </select>
          <button data-code-copy="true" type="button" class="text-[11px] text-zinc-400 hover:text-white px-2 py-0.5 rounded bg-zinc-800">Copiar</button>
        </div>
        <pre contenteditable="true" class="p-3 text-xs font-mono text-indigo-200 outline-none overflow-x-auto">// Escribe tu código aquí...</pre>
      </div><p><br></p>
    `);
  };

  const insertTable = () => {
    insertHtmlAtCursor(`
      <table class="w-full my-3 border-collapse border border-zinc-700 text-xs">
        <thead>
          <tr class="bg-zinc-900">
            <th class="border border-zinc-700 p-2 text-left text-zinc-200">Columna 1</th>
            <th class="border border-zinc-700 p-2 text-left text-zinc-200">Columna 2</th>
            <th class="border border-zinc-700 p-2 text-left text-zinc-200">Columna 3</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="border border-zinc-700 p-2 text-zinc-300">Dato 1</td>
            <td class="border border-zinc-700 p-2 text-zinc-300">Dato 2</td>
            <td class="border border-zinc-700 p-2 text-zinc-300">Dato 3</td>
          </tr>
        </tbody>
      </table><p><br></p>
    `);
  };

  const insertImage = () => {
    const url = window.prompt('URL de la imagen:');
    if (!url?.trim()) return;
    insertHtmlAtCursor(
      `<img src="${url.trim()}" alt="Imagen" class="my-3 max-w-full rounded-lg border border-zinc-800" /><p><br></p>`
    );
  };

  const insertMermaid = () => {
    insertHtmlAtCursor(`
      <div data-mermaid-block="true" contenteditable="false" class="my-4 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
        <div data-mermaid-preview="true" class="flex justify-center overflow-x-auto min-h-[80px] items-center"></div>
        <div class="flex items-center justify-between pt-2 border-t border-zinc-800">
          <span class="text-[11px] font-medium text-indigo-400">Editor de Diagrama (Mermaid)</span>
          <button data-mermaid-render="true" type="button" class="px-2.5 py-1 rounded text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white">✓ Renderizar</button>
        </div>
        <textarea data-mermaid-code="true" rows="4" class="w-full bg-zinc-950 border border-zinc-800 rounded-md p-2.5 text-xs font-mono text-emerald-300 outline-none">graph TD;
  A[Inicio] --> B[Proceso];
  B --> C[Fin];</textarea>
      </div><p><br></p>
    `);
  };

  const handleExportMarkdown = () => {
    const text = editorRef.current?.innerText ?? '';
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${notebook.titulo.replace(/[\[\]]/g, '')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const checkTableSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !editorRef.current) {
      setInTable(false);
      activeCellRef.current = null;
      return;
    }
    let node: Node | null = sel.anchorNode;
    while (node && node !== editorRef.current) {
      if (node instanceof HTMLTableCellElement) {
        activeCellRef.current = node;
        setInTable(true);
        return;
      }
      node = node.parentNode;
    }
    activeCellRef.current = null;
    setInTable(false);
  };

  const handleTableAction = (
    action: 'col-left' | 'col-right' | 'col-del' | 'row-up' | 'row-down' | 'row-del' | 'table-del'
  ) => {
    const cell = activeCellRef.current;
    if (!cell || isViewer) return;
    const row = cell.closest('tr');
    const table = cell.closest('table');
    if (!row || !table) return;

    const colIdx = cell.cellIndex;
    const rowIdx = row.rowIndex;

    if (action === 'table-del') {
      table.remove();
      setInTable(false);
      activeCellRef.current = null;
      triggerSave();
      return;
    }

    if (action === 'col-left' || action === 'col-right') {
      const insertIdx = action === 'col-left' ? colIdx : colIdx + 1;
      Array.from(table.rows).forEach((r) => {
        const isHeader = r.parentElement?.tagName === 'THEAD';
        const newCell = document.createElement(isHeader ? 'th' : 'td');
        newCell.className = isHeader
          ? 'border border-zinc-700 p-2 text-left text-zinc-200'
          : 'border border-zinc-700 p-2 text-zinc-300';
        newCell.textContent = isHeader ? 'Columna' : 'Dato';
        r.insertBefore(newCell, r.cells[insertIdx] ?? null);
      });
    } else if (action === 'col-del') {
      if (row.cells.length <= 1) {
        table.remove();
        setInTable(false);
        activeCellRef.current = null;
      } else {
        Array.from(table.rows).forEach((r) => {
          if (r.cells[colIdx]) r.deleteCell(colIdx);
        });
      }
    } else if (action === 'row-up' || action === 'row-down') {
      const targetIdx = action === 'row-up' ? rowIdx : rowIdx + 1;
      const newRow = table.insertRow(targetIdx);
      for (let i = 0; i < row.cells.length; i++) {
        const td = newRow.insertCell();
        td.className = 'border border-zinc-700 p-2 text-zinc-300';
        td.textContent = 'Dato';
      }
    } else if (action === 'row-del') {
      if (table.rows.length <= 1) {
        table.remove();
        setInTable(false);
        activeCellRef.current = null;
      } else {
        table.deleteRow(rowIdx);
      }
    }

    triggerSave();
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950">
      {/* Header */}
      <header
        className={`px-6 py-3 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/40 ${
          rightCollapsed ? 'pr-14' : ''
        }`}
      >
        <div className="flex items-center gap-2.5">
          <FileText className="w-4 h-4 text-indigo-400" />
          <h2 className="font-semibold text-sm text-zinc-100">{notebook.titulo}</h2>
          {isViewer && (
            <span
              title="Modo solo lectura"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-amber-500/10 text-amber-400 border border-amber-500/20"
            >
              <Lock className="w-3 h-3" /> Solo lectura
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 relative">
          {!isViewer && (
            <button
              onClick={handleExtractTasksFromNotebook}
              disabled={extractingTasks}
              title="Extraer tareas accionables de este Notebook hacia el Copiloto IA"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 transition-colors disabled:opacity-50"
            >
              {extractingTasks ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Zap className="w-3.5 h-3.5" />
              )}
              <span>Extraer Tareas</span>
            </button>
          )}

          <button
            onClick={handleSummarizeOnDemand}
            disabled={summarizing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-600/15 hover:bg-indigo-600/25 text-indigo-300 border border-indigo-500/30 transition-colors disabled:opacity-50"
          >
            {summarizing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>Resumen IA</span>
          </button>

          {showSummaryPopover && (
            <div className="absolute right-0 top-10 z-40 w-80 p-3.5 rounded-xl bg-zinc-900 border border-indigo-500/40 shadow-2xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
                  Resumen Técnico IA
                </span>
                <button
                  onClick={() => setShowSummaryPopover(false)}
                  className="text-zinc-400 hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {summarizing ? (
                <p className="text-xs text-zinc-400 animate-pulse">Generando resumen...</p>
              ) : (
                <p className="text-xs text-zinc-200 leading-relaxed">
                  {summaryText || 'Sin contenido suficiente para resumir.'}
                </p>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            {saving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                <span>Guardando...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Sincronizado</span>
              </>
            )}
          </div>

          <div className="flex -space-x-2">
            {presenceUsers.map((u) => (
              <div
                key={u.socketId}
                title={`${u.nombre} viendo/editando`}
                style={{ backgroundColor: u.color_avatar }}
                className="w-7 h-7 rounded-full border-2 border-zinc-950 flex items-center justify-center text-[11px] font-bold text-white"
              >
                {u.nombre.charAt(0).toUpperCase()}
              </div>
            ))}
          </div>
        </div>
      </header>

      {/* DevNotes WYSIWYG Toolbar */}
      <div className="px-6 py-2 border-b border-zinc-800/80 bg-zinc-900/70 flex flex-wrap items-center gap-1">
        <button onClick={() => exec('bold')} disabled={isViewer} title="Negrita" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => exec('italic')} disabled={isViewer} title="Cursiva" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => exec('underline')} disabled={isViewer} title="Subrayado" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <Underline className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-zinc-800 mx-1" />

        <button onClick={() => exec('formatBlock', 'P')} disabled={isViewer} title="Texto normal" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <Type className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => exec('formatBlock', 'H1')} disabled={isViewer} title="Encabezado H1" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <Heading1 className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => exec('formatBlock', 'H2')} disabled={isViewer} title="Encabezado H2" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <Heading2 className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => exec('formatBlock', 'H3')} disabled={isViewer} title="Encabezado H3" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <Heading3 className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-zinc-800 mx-1" />

        <button onClick={() => exec('insertUnorderedList')} disabled={isViewer} title="Lista con viñetas" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <List className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => exec('insertOrderedList')} disabled={isViewer} title="Lista numerada" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <ListOrdered className="w-3.5 h-3.5" />
        </button>
        <button onClick={insertCodeBlock} disabled={isViewer} title="Bloque de código" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <Code2 className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-zinc-800 mx-1" />

        <button onClick={() => exec('justifyLeft')} disabled={isViewer} title="Alinear izquierda" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <AlignLeft className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => exec('justifyCenter')} disabled={isViewer} title="Centrar" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <AlignCenter className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => exec('justifyRight')} disabled={isViewer} title="Alinear derecha" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <AlignRight className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-zinc-800 mx-1" />

        <button onClick={insertTable} disabled={isViewer} title="Insertar tabla" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <Table className="w-3.5 h-3.5" />
        </button>
        <button onClick={insertImage} disabled={isViewer} title="Insertar imagen" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <ImageIcon className="w-3.5 h-3.5" />
        </button>
        <button onClick={insertMermaid} disabled={isViewer} title="Insertar diagrama Mermaid" className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40">
          <GitBranch className="w-3.5 h-3.5" />
        </button>

        <div className="flex-1" />

        <button onClick={handleExportMarkdown} title="Exportar a Markdown" className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300">
          <Download className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => window.print()} title="Exportar a PDF" className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300">
          <Printer className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Contextual Table Sub-Toolbar */}
      {inTable && !isViewer && (
        <div className="px-6 py-1.5 border-b border-indigo-500/30 bg-indigo-950/30 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-indigo-300 font-semibold mr-1">Tabla:</span>
          <button
            onClick={() => handleTableAction('col-left')}
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
          >
            + Col Izq
          </button>
          <button
            onClick={() => handleTableAction('col-right')}
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
          >
            + Col Der
          </button>
          <button
            onClick={() => handleTableAction('col-del')}
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
          >
            - Col
          </button>

          <div className="w-px h-3.5 bg-zinc-700 mx-1" />

          <button
            onClick={() => handleTableAction('row-up')}
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
          >
            + Fila Arriba
          </button>
          <button
            onClick={() => handleTableAction('row-down')}
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
          >
            + Fila Abajo
          </button>
          <button
            onClick={() => handleTableAction('row-del')}
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
          >
            - Fila
          </button>

          <div className="w-px h-3.5 bg-zinc-700 mx-1" />

          <button
            onClick={() => handleTableAction('table-del')}
            className="px-2 py-1 rounded bg-red-600/20 hover:bg-red-600/40 text-red-300 border border-red-500/30 font-medium"
          >
            Borrar Tabla
          </button>
        </div>
      )}

      {/* WYSIWYG Editor Area with Google Docs-style Live Collaboration */}
      <div className="flex-1 p-6 overflow-y-auto flex flex-col gap-4 relative">
        {typingInfo && (
          <div
            style={{ backgroundColor: typingInfo.color }}
            className="self-start px-3 py-1 rounded-full text-xs font-medium text-white shadow-lg animate-pulse"
          >
            ✍️ {typingInfo.name} está editando en tiempo real...
          </div>
        )}

        <div
          ref={editorRef}
          contentEditable={!isViewer}
          suppressContentEditableWarning
          onInput={triggerSave}
          onKeyUp={checkTableSelection}
          onMouseUp={checkTableSelection}
          style={
            typingInfo
              ? {
                  borderColor: typingInfo.color,
                  boxShadow: `0 0 0 1px ${typingInfo.color}40`,
                }
              : undefined
          }
          className="flex-1 w-full bg-zinc-900/50 border border-zinc-800 rounded-lg p-6 text-sm text-zinc-200 leading-relaxed focus:outline-none overflow-y-auto [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mb-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6"
        />
      </div>
    </div>
  );
};
