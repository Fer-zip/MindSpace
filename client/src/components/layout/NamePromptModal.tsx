import React, { useState } from 'react';
import { X } from 'lucide-react';

interface NamePromptModalProps {
  title: string;
  label: string;
  initialValue?: string;
  confirmText?: string;
  isDanger?: boolean;
  isConfirmOnly?: boolean;
  message?: string;
  onClose: () => void;
  onConfirm: (value: string) => Promise<void>;
}

export const NamePromptModal: React.FC<NamePromptModalProps> = ({
  title,
  label,
  initialValue = '',
  confirmText = 'Guardar',
  isDanger = false,
  isConfirmOnly = false,
  message,
  onClose,
  onConfirm,
}) => {
  const [value, setValue] = useState(initialValue);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfirmOnly && !value.trim()) return;
    setSubmitting(true);
    try {
      await onConfirm(value.trim());
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
          <h3 className="font-semibold text-sm text-zinc-100">{title}</h3>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {isConfirmOnly ? (
            <p className="text-xs text-zinc-300 leading-relaxed">{message}</p>
          ) : (
            <div>
              <label className="text-xs font-medium text-zinc-400 block mb-1">{label}</label>
              <input
                type="text"
                required
                autoFocus
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md text-xs text-zinc-300 hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium text-white disabled:opacity-50 ${
                isDanger ? 'bg-red-600 hover:bg-red-500' : 'bg-indigo-600 hover:bg-indigo-500'
              }`}
            >
              {submitting ? 'Procesando...' : confirmText}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
