import React, { useEffect, useState } from 'react';
import { Loader2, UserPlus, X } from 'lucide-react';
import { api } from '../../services/api';

interface AddMemberModalProps {
  workspaceId: string;
  onClose: () => void;
  onAdded: () => Promise<void>;
}

interface AvailableUser {
  id: string;
  nombre: string;
  email: string;
  color_avatar: string;
}

export const AddMemberModal: React.FC<AddMemberModalProps> = ({
  workspaceId,
  onClose,
  onAdded,
}) => {
  const [users, setUsers] = useState<AvailableUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [rol, setRol] = useState<'MEMBER' | 'VIEWER'>('MEMBER');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .getAvailableUsers(workspaceId)
      .then((list) => {
        setUsers(list);
        if (list.length > 0) setSelectedUserId(list[0].id);
      })
      .finally(() => setLoading(false));
  }, [workspaceId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    setSubmitting(true);
    try {
      await api.addWorkspaceMember(workspaceId, { id_usuario: selectedUserId, rol });
      await onAdded();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-indigo-400" />
            <h3 className="font-semibold text-sm text-zinc-100">Añadir Miembro</h3>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {loading ? (
            <div className="flex items-center gap-2 text-xs text-zinc-400 py-4">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
              <span>Cargando usuarios disponibles...</span>
            </div>
          ) : users.length === 0 ? (
            <p className="text-xs text-zinc-400 py-2">
              Todos los usuarios disponibles ya son miembros de este workspace.
            </p>
          ) : (
            <>
              <div>
                <label className="text-xs font-medium text-zinc-400 block mb-1">Usuario</label>
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombre} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-zinc-400 block mb-1">
                  Rol asignado
                </label>
                <select
                  value={rol}
                  onChange={(e) => setRol(e.target.value as 'MEMBER' | 'VIEWER')}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="MEMBER">MEMBER (Developer)</option>
                  <option value="VIEWER">VIEWER (Solo lectura)</option>
                </select>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md text-xs text-zinc-300 hover:bg-zinc-800"
            >
              Cancelar
            </button>
            {users.length > 0 && !loading && (
              <button
                type="submit"
                disabled={submitting}
                className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
              >
                {submitting ? 'Añadiendo...' : 'Añadir Miembro'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
