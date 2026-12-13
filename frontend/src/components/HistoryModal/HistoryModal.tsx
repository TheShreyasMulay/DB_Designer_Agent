import { useState, useEffect } from 'react';
import { X, Clock, Database, Loader2, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import type { SavedSchema } from '../../services/api';
import { useSchemaStore } from '../../store/schemaStore';

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HistoryModal = ({ isOpen, onClose }: HistoryModalProps) => {
  const [schemas, setSchemas] = useState<SavedSchema[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setSchema = useSchemaStore(state => state.setSchema);
  const setUserPrompt = useSchemaStore(state => state.setUserPrompt);

  useEffect(() => {
    if (isOpen) {
      loadHistory();
    }
  }, [isOpen]);

  const loadHistory = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.getSchemas();
      setSchemas(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load history');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelect = (saved: SavedSchema) => {
    setSchema(saved.schema_data);
    setUserPrompt(saved.prompt);
    onClose();
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeletingId(id);
    try {
      await api.deleteSchema(id);
      setSchemas(prev => prev.filter(s => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete schema');
    } finally {
      setDeletingId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] animate-fade-in">
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-blue-500" />
            Schema History
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500">
              <Loader2 className="w-8 h-8 animate-spin text-blue-500 mb-4" />
              <p>Loading history...</p>
            </div>
          ) : error ? (
            <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 rounded-xl text-sm">
              {error}
            </div>
          ) : schemas.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <Database className="w-12 h-12 mx-auto mb-4 opacity-25" />
              <p className="text-lg font-medium text-slate-700 dark:text-slate-300">No history found</p>
              <p className="text-sm mt-1">Generate a schema to see it here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {schemas.map((saved) => (
                <div
                  key={saved.id}
                  onClick={() => handleSelect(saved)}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#171b24] hover:border-blue-500/50 cursor-pointer transition-all group"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <p className="text-sm text-slate-800 dark:text-slate-200 line-clamp-2 flex-1 font-medium">
                      {saved.prompt}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => handleDelete(e, saved.id)}
                      disabled={deletingId === saved.id}
                      title="Delete saved schema"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                    >
                      {deletingId === saved.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5" />
                        {saved.schema_data?.tables?.length || 0} Tables
                      </span>
                      <span className="uppercase px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-[10px] font-bold tracking-wider">
                        {saved.dialect}
                      </span>
                    </div>
                    <span>{new Date(saved.created_at).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
