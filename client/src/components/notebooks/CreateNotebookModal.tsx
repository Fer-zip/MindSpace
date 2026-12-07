import React, { useState } from 'react';
import { BookOpen, X } from 'lucide-react';

interface CreateNotebookModalProps {
  onClose: () => void;
  onCreate: (titulo: string, contenido?: string) => Promise<void>;
}

const ADR_TEMPLATE = `# ADR: Título de la Decisión

## Contexto
Describe el problema técnico o necesidad arquitectónica.

## Decisión
Explica la solución elegida y sus ventajas.

## Consecuencias
- Impacto positivo:
- Riesgos o trade-offs:
`;

export const CreateNotebookModal: React.FC<CreateNotebookModalProps> = ({
  onClose,
  onCreate,
}) => {
  const [titulo, setTitulo] = useState('');
  const [template, setTemplate] = useState<'blank' | 'adr'>('blank');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;
    setSubmitting(true);
    try {
      await onCreate(titulo.trim(), template === 'adr' ? ADR_TEMPLATE : undefined);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-400" />
            <h3 className="font-semibold text-sm text-zinc-100">Crear Nuevo Notebook</h3>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="text-xs font-medium text-zinc-400 block mb-1">
              Título del Notebook
            </label>
            <input
              type="text"
              required
              autoFocus
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej: [[ADR-Cache]]"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-400 block mb-1.5">
              Plantilla Inicial
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTemplate('blank')}
                className={`p-2.5 rounded-lg border text-left text-xs transition-colors ${
                  template === 'blank'
                    ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div className="font-medium text-zinc-200">En blanco</div>
                <div className="text-[11px] text-zinc-500 mt-0.5">Documento libre</div>
              </button>
              <button
                type="button"
                onClick={() => setTemplate('adr')}
                className={`p-2.5 rounded-lg border text-left text-xs transition-colors ${
                  template === 'adr'
                    ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div className="font-medium text-zinc-200">Plantilla ADR</div>
                <div className="text-[11px] text-zinc-500 mt-0.5">Decisión técnica</div>
              </button>
            </div>
          </div>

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
              disabled={submitting || !titulo.trim()}
              className="px-4 py-2 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
            >
              {submitting ? 'Creando...' : 'Crear Notebook'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
