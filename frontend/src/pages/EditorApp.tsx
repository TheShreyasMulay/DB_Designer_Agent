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
  useAgentTrace,
} from '../store/schemaStore';
import { Table as TableIcon, Plus, AlertTriangle, X, Bot, ArrowRight } from 'lucide-react';
import { generateId } from '../engine/types';

export function EditorApp() {
  const tables = useTables();
  const searchQuery = useSearchQuery();
  const selectedTableId = useSelectedTableId();
  const warnings = useWarnings();
  const agentTrace = useAgentTrace();
  const selectTable = useSchemaStore((s) => s.selectTable);
  const addTable = useSchemaStore((s) => s.addTable);
  const setWarnings = useSchemaStore((s) => s.setWarnings);
  const setActiveTab = useSchemaStore((s) => s.setActiveTab);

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
    <div className="h-screen flex flex-col bg-[#edf5ff] dark:bg-[#07090f] overflow-hidden text-slate-800 dark:text-slate-200 transition-colors">
      <Header />

      <main className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <aside className="w-[340px] border-r border-sky-200/80 dark:border-slate-800/90 bg-[#f5f9ff] dark:bg-[#0f1219] flex flex-col overflow-y-auto transition-colors">
          <div className="p-4 space-y-5 flex-1">
            <ErrorBanner />

            {warnings.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex items-start gap-2.5 text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                <div className="flex-1 text-amber-700 dark:text-amber-300/90 space-y-1">
                  <div className="font-semibold text-amber-800 dark:text-amber-300">
                    Notices ({warnings.length})
                  </div>
                  <p className="line-clamp-2">{warnings[0]}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setWarnings([])}
                  className="p-0.5 text-amber-600 dark:text-amber-400 hover:opacity-75"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <PromptInput />

            {/* Multi-Agent Summary Card */}
            {agentTrace.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('agents')}
                className="w-full text-left p-3 rounded-xl border border-indigo-500/25 bg-indigo-500/5 hover:bg-indigo-500/10 transition-colors flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {agentTrace.length} Agents Executed
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Inspect task decomposition & trace
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
              </button>
            )}

            {/* Active Schema Entities */}
            {tables.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wider uppercase">
                    Entities ({filteredTables.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddTable(!showAddTable)}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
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
                      className="flex-1 bg-slate-50 dark:bg-[#171b24] border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded-lg font-medium cursor-pointer"
                    >
                      Add
                    </button>
                  </form>
                )}

                <div className="space-y-1">
                  {filteredTables.map((table) => {
                    const isSelected = selectedTableId === table.id;
                    return (
                      <div
                        key={table.id}
                        onClick={() => selectTable(isSelected ? null : table.id)}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-blue-500/10 border border-blue-500/40 text-blue-700 dark:text-white'
                            : 'hover:bg-slate-100 dark:hover:bg-[#171b24] text-slate-700 dark:text-slate-300 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <TableIcon
                            className={`w-4 h-4 flex-shrink-0 ${
                              isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                            }`}
                          />
                          <span className="text-sm font-medium truncate">{table.name}</span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-[#090b10] px-2 py-0.5 rounded-md">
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
        </aside>

        {/* Main Workspace Area */}
        <div className="flex-1 flex flex-col bg-[#e7f2fe] dark:bg-[#06080d] relative overflow-hidden transition-colors">
          <SchemaVisualizer />
        </div>
      </main>
    </div>
  );
}
