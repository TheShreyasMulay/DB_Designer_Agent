import { useState } from 'react';
import { Header, ErrorBanner } from '../components/common';
import { PromptInput } from '../components/PromptInput';
import { SchemaVisualizer } from '../components/SchemaVisualizer';
import {
  useTables,
  useSchemaStore,
  useSearchQuery,
  useSelectedTableId,
  useWarnings,
} from '../store/schemaStore';
import { Table as TableIcon, Plus, AlertTriangle, X } from 'lucide-react';
import { generateId } from '../engine/types';

export function EditorApp() {
  const tables = useTables();
  const searchQuery = useSearchQuery();
  const selectedTableId = useSelectedTableId();
  const warnings = useWarnings();
  const selectTable = useSchemaStore((s) => s.selectTable);
  const addTable = useSchemaStore((s) => s.addTable);
  const setWarnings = useSchemaStore((s) => s.setWarnings);

  const [showAddTable, setShowAddTable] = useState(false);
  const [newTableName, setNewTableName] = useState('');

  const query = searchQuery.trim().toLowerCase();
  const filteredTables = query
    ? tables.filter(
        (t) =>
          t.name.toLowerCase().includes(query) ||
          t.columns.some((c) => c.name.toLowerCase().includes(query)),
      )
    : tables;

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTableName.trim().toLowerCase().replace(/\s+/g, '_');
    if (!cleaned) return;
    const id = generateId();
    addTable({
      id,
      name: cleaned,
      columns: [
        {
          id: generateId(),
          name: 'id',
          type: 'serial',
          isPrimaryKey: true,
          isNullable: false,
          isUnique: true,
        },
        {
          id: generateId(),
          name: 'created_at',
          type: 'timestamptz',
          isPrimaryKey: false,
          isNullable: false,
          isUnique: false,
          defaultValue: 'CURRENT_TIMESTAMP',
        },
      ],
      indexes: [],
      foreignKeys: [],
    });
    selectTable(id);
    setNewTableName('');
    setShowAddTable(false);
  };

  return (
    <div className="h-screen flex flex-col bg-[#0b0c10] overflow-hidden text-slate-300">
      <Header />

      <main className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <div className="w-[340px] border-r border-surface-700 bg-[#12141a] flex flex-col overflow-y-auto">
          <div className="p-4 space-y-5 flex-1">
            <ErrorBanner />

            {warnings.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex items-start gap-2.5 text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <div className="flex-1 text-amber-300/90 space-y-1">
                  <div className="font-semibold text-amber-300">Notices ({warnings.length})</div>
                  <p className="line-clamp-2">{warnings[0]}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setWarnings([])}
                  className="p-0.5 text-amber-400 hover:text-amber-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <PromptInput />

            {/* Active Schema Entities */}
            {tables.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-400 tracking-wider uppercase">
                    Active Schema Entities ({filteredTables.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddTable(!showAddTable)}
                    className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Table
                  </button>
                </div>

                {showAddTable && (
                  <form onSubmit={handleAddTable} className="flex gap-2">
                    <input
                      type="text"
                      value={newTableName}
                      onChange={(e) => setNewTableName(e.target.value)}
                      placeholder="table_name"
                      className="flex-1 bg-[#1a1d24] border border-[#2d3139] rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded-lg font-medium"
                    >
                      Add
                    </button>
                  </form>
                )}
                
                <div className="space-y-1">
                  {filteredTables.map((table, index) => {
                    const isSelected = selectedTableId
                      ? selectedTableId === table.id
                      : index === 0;
                    return (
                      <div 
                        key={table.id}
                        onClick={() => selectTable(selectedTableId === table.id ? null : table.id)}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#1a1d24] border border-blue-500/40'
                            : 'hover:bg-[#1a1d24]/50 text-slate-400 hover:text-slate-200 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <TableIcon className={`w-4 h-4 flex-shrink-0 ${isSelected ? 'text-blue-500' : 'text-slate-500'}`} />
                          <span className={`text-sm font-medium truncate ${isSelected ? 'text-slate-200' : ''}`}>
                            {table.name}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 bg-[#0f1117] px-2 py-0.5 rounded">
                          {table.columns.length} cols
                        </span>
                      </div>
                    );
                  })}
                  {filteredTables.length === 0 && (
                    <p className="text-xs text-slate-500 py-3 text-center">
                      No tables match "{searchQuery}"
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Main Workspace Area */}
        <div className="flex-1 flex flex-col bg-[#050608] relative overflow-hidden">
          <SchemaVisualizer />
        </div>
      </main>
    </div>
  );
}
