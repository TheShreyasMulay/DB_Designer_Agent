import { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { 
  Network, 
  ZoomIn,
  ZoomOut,
  Hand,
  MousePointer2,
  Maximize2,
  Download,
  GitFork,
  Plus,
  Trash2,
  X,
  Key,
  Link2,
  Table as TableIcon,
} from 'lucide-react';
import {
  useSchemaStore,
  useCompiledMermaid,
  useActiveTab,
  useSelectedTableId,
  type WorkspaceTab,
} from '../../store/schemaStore';
import { SQLEditor } from '../SQLEditor';
import type { Cardinality, ColumnType, OnDeleteAction } from '../../engine/types';
import { generateId } from '../../engine/types';

// Initialize Mermaid with Dark Theme
mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  themeVariables: {
    primaryColor: '#1e293b',
    primaryTextColor: '#f8fafc',
    primaryBorderColor: '#334155',
    lineColor: '#3b82f6',
    secondaryColor: '#0ea5e9',
    tertiaryColor: '#1e293b',
    background: 'transparent',
    mainBkg: '#1e293b',
    nodeBorder: '#334155',
    clusterBkg: '#0f172a',
    titleColor: '#f8fafc',
    edgeLabelBackground: '#1e293b',
    fontFamily: 'Inter, system-ui, sans-serif'
  },
  er: {
    useMaxWidth: true,
    layoutDirection: 'TB',
    minEntityWidth: 200,
    minEntityHeight: 100,
  },
});

const MermaidDiagram = ({ diagram, schemaName }: { diagram: string; schemaName?: string }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [svgContent, setSvgContent] = useState<string>('');
  const [scale, setScale] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const renderDiagram = async () => {
      if (!diagram) {
        setSvgContent('');
        return;
      }

      try {
        setError(null);
        const id = `mermaid-${Date.now()}`;
        const { svg } = await mermaid.render(id, diagram);
        setSvgContent(svg);
      } catch (err) {
        console.error('Mermaid render error:', err);
        setError(err instanceof Error ? err.message : 'Failed to render diagram');
      }
    };

    renderDiagram();
  }, [diagram]);

  const handleZoomIn = () => setScale(prev => Math.min(prev + 0.2, 3));
  const handleZoomOut = () => setScale(prev => Math.max(prev - 0.2, 0.3));
  const handleResetZoom = () => { setScale(1); setPanOffset({ x: 0, y: 0 }); };

  const handleDownloadSVG = () => {
    if (!svgContent) return;
    const blob = new Blob([svgContent], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const base = (schemaName || 'er_diagram').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    a.download = `${base}_diagram.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (isPanning) {
      setDragStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning && e.buttons === 1) {
      setPanOffset({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setScale(prev => Math.max(0.3, Math.min(3, prev + delta)));
    }
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-red-400 text-sm p-6 gap-4 overflow-auto">
        <p>Diagram rendering error: {error}</p>
        <pre className="w-full max-w-2xl bg-[#12141a] border border-[#2d3139] rounded-lg p-4 text-xs text-slate-300 overflow-auto font-mono">
          {diagram}
        </pre>
      </div>
    );
  }

  if (!diagram) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-4">
        <Network className="w-16 h-16 opacity-30" />
        <p className="text-sm">Generate a schema to view the ER diagram</p>
      </div>
    );
  }

  return (
    <>
      {/* Floating Toolbar */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-[#12141a]/90 backdrop-blur border border-[#2d3139] rounded-2xl px-4 py-2 flex items-center gap-3 shadow-xl select-none">
        <button
          type="button"
          onClick={handleZoomIn}
          className="text-slate-400 hover:text-white transition-colors p-1"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          className="text-slate-400 hover:text-white transition-colors p-1"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="text-[10px] text-slate-500 font-mono min-w-[3rem] text-center">
          {Math.round(scale * 100)}%
        </span>
        <div className="w-px h-4 bg-surface-600"></div>
        <button
          type="button"
          onClick={() => setIsPanning(true)}
          className={`transition-colors p-1 ${isPanning ? 'text-blue-500' : 'text-slate-400 hover:text-white'}`}
          title="Pan Mode"
        >
          <Hand className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setIsPanning(false)}
          className={`transition-colors p-1 ${!isPanning ? 'text-blue-500' : 'text-slate-400 hover:text-white'}`}
          title="Select Mode"
        >
          <MousePointer2 className="w-4 h-4" />
        </button>
        <div className="w-px h-4 bg-surface-600"></div>
        <button
          type="button"
          onClick={handleResetZoom}
          className="text-slate-400 hover:text-white transition-colors p-1"
          title="Reset View"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleDownloadSVG}
          disabled={!svgContent}
          className="text-slate-400 hover:text-white transition-colors p-1 disabled:opacity-40"
          title="Download SVG"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>

      {/* Diagram Canvas */}
      <div
        ref={containerRef}
        className={`w-full h-full overflow-hidden flex items-center justify-center ${isPanning ? 'cursor-grab active:cursor-grabbing' : ''}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onWheel={handleWheel}
        style={{
          backgroundImage: 'radial-gradient(#2d3139 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <div
          style={{
            transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${scale})`,
            transformOrigin: 'center center',
            transition: isPanning ? 'none' : 'transform 0.2s ease',
          }}
          className="[&>svg]:max-w-[90%] [&>svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />
      </div>
    </>
  );
};

const COLUMN_TYPES: ColumnType[] = [
  'integer', 'bigint', 'serial', 'varchar', 'text', 'boolean',
  'date', 'timestamp', 'timestamptz', 'decimal', 'numeric', 'uuid', 'jsonb', 'enum',
];

const TableInspector = () => {
  const schema = useSchemaStore((s) => s.schema);
  const selectedTableId = useSelectedTableId();
  const selectTable = useSchemaStore((s) => s.selectTable);
  const addColumn = useSchemaStore((s) => s.addColumn);
  const deleteColumn = useSchemaStore((s) => s.deleteColumn);
  const deleteTable = useSchemaStore((s) => s.deleteTable);

  const [showAddCol, setShowAddCol] = useState(false);
  const [colName, setColName] = useState('');
  const [colType, setColType] = useState<ColumnType>('varchar');
  const [colNullable, setColNullable] = useState(true);
  const [colUnique, setColUnique] = useState(false);

  const table = schema?.tables.find((t) => t.id === selectedTableId);
  if (!table) return null;

  const fkCols = new Set((table.foreignKeys || []).map((fk) => fk.columnName));

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = colName.trim().toLowerCase().replace(/\s+/g, '_');
    if (!cleaned) return;
    addColumn(table.id, {
      id: generateId(),
      name: cleaned,
      type: colType,
      length: colType === 'varchar' ? 255 : undefined,
      isPrimaryKey: false,
      isNullable: colNullable,
      isUnique: colUnique,
    });
    setColName('');
    setColType('varchar');
    setColNullable(true);
    setColUnique(false);
    setShowAddCol(false);
  };

  return (
    <aside className="w-80 lg:w-96 border-l border-[#2d3139] bg-[#12141a] flex flex-col h-full overflow-hidden z-20">
      <div className="p-4 border-b border-[#2d3139] flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <TableIcon className="w-4 h-4 text-blue-400 flex-shrink-0" />
          <h3 className="text-sm font-bold text-white truncate">{table.name}</h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              deleteTable(table.id);
              selectTable(null);
            }}
            className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
            title="Delete Table"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => selectTable(null)}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title="Close Inspector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {table.comment && (
          <p className="text-xs text-slate-400 bg-[#1a1d24] rounded-lg p-3 border border-[#2d3139]">
            {table.comment}
          </p>
        )}

        {/* Columns */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Columns ({table.columns.length})
            </span>
            <button
              type="button"
              onClick={() => setShowAddCol(!showAddCol)}
              className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Column
            </button>
          </div>

          {showAddCol && (
            <form onSubmit={handleAddColumn} className="mb-3 bg-[#1a1d24] border border-[#2d3139] rounded-lg p-3 space-y-2.5">
              <input
                type="text"
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                placeholder="column_name"
                className="w-full bg-[#12141a] border border-[#2d3139] rounded px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              />
              <select
                value={colType}
                onChange={(e) => setColType(e.target.value as ColumnType)}
                className="w-full bg-[#12141a] border border-[#2d3139] rounded px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              >
                {COLUMN_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <div className="flex items-center gap-4 text-xs text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={colNullable}
                    onChange={(e) => setColNullable(e.target.checked)}
                  />
                  Nullable
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={colUnique}
                    onChange={(e) => setColUnique(e.target.checked)}
                  />
                  Unique
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddCol(false)}
                  className="px-2.5 py-1 text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded font-medium"
                >
                  Add
                </button>
              </div>
            </form>
          )}

          <div className="space-y-1.5">
            {table.columns.map((col) => {
              const isFk = fkCols.has(col.name);
              return (
                <div
                  key={col.id}
                  className="bg-[#1a1d24] border border-[#2d3139] rounded-lg px-3 py-2 flex items-center justify-between gap-2 group"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {col.isPrimaryKey && (
                        <span title="Primary Key" className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 font-bold flex items-center gap-0.5">
                          <Key className="w-2.5 h-2.5" /> PK
                        </span>
                      )}
                      {isFk && (
                        <span title="Foreign Key" className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-400 font-bold flex items-center gap-0.5">
                          <Link2 className="w-2.5 h-2.5" /> FK
                        </span>
                      )}
                      {col.isUnique && !col.isPrimaryKey && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-400 font-bold">
                          UK
                        </span>
                      )}
                      <span className="text-xs font-medium text-slate-200 truncate">{col.name}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                      {col.type}
                      {col.length ? `(${col.length})` : ''}
                      {!col.isNullable ? ' • NOT NULL' : ''}
                    </div>
                  </div>
                  {!col.isPrimaryKey && (
                    <button
                      type="button"
                      onClick={() => deleteColumn(table.id, col.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400 transition-all"
                      title="Delete Column"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Foreign Keys */}
        {table.foreignKeys?.length > 0 && (
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
              Foreign Keys ({table.foreignKeys.length})
            </span>
            <div className="space-y-1.5">
              {table.foreignKeys.map((fk) => (
                <div key={fk.id} className="bg-[#1a1d24] border border-[#2d3139] rounded-lg px-3 py-2 text-xs">
                  <div className="text-slate-200 font-mono">
                    {fk.columnName} → {fk.referencedTable}.{fk.referencedColumn}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    ON DELETE {fk.onDelete}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Indexes */}
        {table.indexes?.length > 0 && (
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
              Indexes ({table.indexes.length})
            </span>
            <div className="space-y-1.5">
              {table.indexes.map((idx) => (
                <div key={idx.id} className="bg-[#1a1d24] border border-[#2d3139] rounded-lg px-3 py-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200 font-mono truncate">{idx.name}</span>
                    {idx.isUnique && (
                      <span className="text-[10px] bg-purple-500/15 text-purple-400 px-1.5 py-0.5 rounded">UNIQUE</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    ({idx.columns.join(', ')}) {idx.type ? `• ${idx.type}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

const RelationshipsPanel = () => {
  const schema = useSchemaStore((s) => s.schema);
  const changeCardinality = useSchemaStore((s) => s.changeCardinality);
  const deleteRelationship = useSchemaStore((s) => s.deleteRelationship);
  const addRelationship = useSchemaStore((s) => s.addRelationship);

  const [showAdd, setShowAdd] = useState(false);
  const [sourceTable, setSourceTable] = useState('');
  const [targetTable, setTargetTable] = useState('');
  const [cardinality, setCardinality] = useState<Cardinality>('one-to-many');
  const [onDelete, setOnDelete] = useState<OnDeleteAction>('CASCADE');

  if (!schema || !schema.tables.length) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-3">
        <GitFork className="w-12 h-12 opacity-30" />
        <p className="text-sm">Generate a schema to inspect and manage relationships</p>
      </div>
    );
  }

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const src = sourceTable || schema.tables[0]?.name;
    const tgt = targetTable || schema.tables[Math.min(1, schema.tables.length - 1)]?.name;
    if (!src || !tgt) return;

    addRelationship({
      id: generateId(),
      name: `${src}_to_${tgt}`,
      sourceTable: src,
      sourceColumn: 'id',
      targetTable: tgt,
      targetColumn: `${src.replace(/s$/, '')}_id`,
      cardinality,
      onDelete,
      ...(cardinality === 'many-to-many'
        ? {
            junctionTable: {
              name: `${src}_${tgt}`,
              sourceColumn: `${src}_id`,
              targetColumn: `${tgt}_id`,
            },
          }
        : {}),
    });
    setShowAdd(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-white">Entity Relationships</h3>
          <p className="text-xs text-slate-400">Inspect cardinalities or add new links between tables</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Relationship
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="bg-[#12141a] border border-[#2d3139] rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="text-[10px] uppercase text-slate-500 font-semibold block mb-1">Source Table</label>
            <select
              value={sourceTable || schema.tables[0]?.name}
              onChange={(e) => setSourceTable(e.target.value)}
              className="w-full bg-[#1a1d24] border border-[#2d3139] rounded-lg px-3 py-2 text-xs text-slate-200"
            >
              {schema.tables.map((t) => (
                <option key={t.id} value={t.name}>{t.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] uppercase text-slate-500 font-semibold block mb-1">Target Table</label>
            <select
              value={targetTable || schema.tables[Math.min(1, schema.tables.length - 1)]?.name}
              onChange={(e) => setTargetTable(e.target.value)}
              className="w-full bg-[#1a1d24] border border-[#2d3139] rounded-lg px-3 py-2 text-xs text-slate-200"
            >
              {schema.tables.map((t) => (
                <option key={t.id} value={t.name}>{t.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] uppercase text-slate-500 font-semibold block mb-1">Cardinality</label>
            <select
              value={cardinality}
              onChange={(e) => setCardinality(e.target.value as Cardinality)}
              className="w-full bg-[#1a1d24] border border-[#2d3139] rounded-lg px-3 py-2 text-xs text-slate-200"
            >
              <option value="one-to-one">One to One (1:1)</option>
              <option value="one-to-many">One to Many (1:N)</option>
              <option value="many-to-many">Many to Many (N:M)</option>
            </select>
          </div>
          <div className="flex gap-2">
            <select
              value={onDelete}
              onChange={(e) => setOnDelete(e.target.value as OnDeleteAction)}
              className="flex-1 bg-[#1a1d24] border border-[#2d3139] rounded-lg px-2 py-2 text-xs text-slate-200"
            >
              <option value="CASCADE">CASCADE</option>
              <option value="SET NULL">SET NULL</option>
              <option value="RESTRICT">RESTRICT</option>
              <option value="NO ACTION">NO ACTION</option>
            </select>
            <button type="submit" className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white text-xs font-medium rounded-lg">
              Save
            </button>
          </div>
        </form>
      )}

      {!schema.relationships.length ? (
        <div className="text-center py-12 text-slate-500 text-sm bg-[#12141a] border border-[#2d3139] rounded-xl">
          No relationships defined yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {schema.relationships.map((rel) => (
            <div
              key={rel.id}
              className="bg-[#12141a] border border-[#2d3139] rounded-xl p-4 flex items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-white flex-wrap">
                  <span className="text-blue-400 font-mono">{rel.sourceTable}.{rel.sourceColumn}</span>
                  <span className="text-slate-500">→</span>
                  <span className="text-emerald-400 font-mono">{rel.targetTable}.{rel.targetColumn}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                  <span>{rel.name}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1a1d24] text-slate-300 font-mono">
                    ON DELETE {rel.onDelete}
                  </span>
                  {rel.junctionTable && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 font-mono">
                      via {rel.junctionTable.name}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <select
                  value={rel.cardinality}
                  onChange={(e) => changeCardinality(rel.id, e.target.value as Cardinality)}
                  className="bg-[#1a1d24] border border-[#2d3139] rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  <option value="one-to-one">1:1</option>
                  <option value="one-to-many">1:N</option>
                  <option value="many-to-many">N:M</option>
                </select>
                <button
                  type="button"
                  onClick={() => deleteRelationship(rel.id)}
                  className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                  title="Delete Relationship"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const SchemaVisualizer = () => {
  const compiledMermaid = useCompiledMermaid();
  const schema = useSchemaStore((state) => state.schema);
  const activeTab = useActiveTab();
  const setActiveTab = useSchemaStore((state) => state.setActiveTab);

  // Dynamic counts
  const tableCount = schema?.tables?.length ?? 0;
  const relationCount = schema?.relationships?.length ?? 0;
  const viewCount = schema?.views?.length ?? 0;
  const triggerCount = schema?.triggers?.length ?? 0;
  const fnCount = (schema?.functions?.length ?? 0) + (schema?.storedProcedures?.length ?? 0);
  const fkCount = schema?.tables?.reduce((sum, t) => sum + (t.foreignKeys?.length ?? 0), 0) ?? 0;
  const indexCount = schema?.tables?.reduce((sum, t) => sum + (t.indexes?.length ?? 0), 0) ?? 0;

  const tabs: { key: WorkspaceTab; label: string; count?: number }[] = [
    { key: 'diagram', label: 'ER Diagram' },
    { key: 'queries', label: 'DDL Queries' },
    { key: 'relationships', label: 'Relationships', count: relationCount },
    { key: 'views', label: 'Views & Functions', count: viewCount + fnCount },
    { key: 'triggers', label: 'Triggers', count: triggerCount },
  ];

  return (
    <div className="flex flex-col h-full w-full relative overflow-hidden">
      {/* Top Navigation Bar inside Workspace */}
      <div className="flex items-center justify-between px-6 pt-4 relative z-10 w-full border-b border-[#1a1d24]">
        <div className="flex items-center gap-6 w-full overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap border-b-2 ${
                activeTab === tab.key 
                  ? 'text-blue-500 border-blue-500' 
                  : 'text-slate-400 hover:text-slate-200 border-transparent'
              }`}
            >
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && (
                <span className="text-[10px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded-full font-mono">
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content + Optional Table Inspector */}
      <div className="flex-1 flex overflow-hidden relative">
        <div className="flex-1 flex flex-col overflow-hidden relative">
          {activeTab === 'diagram' && (
            <div className="flex-1 w-full relative overflow-hidden">
              <MermaidDiagram diagram={compiledMermaid} schemaName={schema?.name} />
            </div>
          )}

          {activeTab === 'queries' && (
            <div className="flex-1 overflow-auto p-6">
              <SQLEditor />
            </div>
          )}

          {activeTab === 'relationships' && (
            <div className="flex-1 overflow-auto p-6">
              <RelationshipsPanel />
            </div>
          )}

          {activeTab === 'views' && (
            <div className="flex-1 overflow-auto p-6 space-y-6">
              {(!schema?.views?.length && !schema?.functions?.length && !schema?.storedProcedures?.length) ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-4">
                  <p className="text-sm">No views, functions, or procedures in this schema</p>
                </div>
              ) : (
                <>
                  {/* Views */}
                  {schema?.views?.map((view) => (
                    <div key={view.id} className="bg-[#12141a] rounded-xl border border-[#2d3139] p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-[10px] uppercase font-bold tracking-wider bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded">
                          {view.isMaterialized ? 'Materialized View' : 'View'}
                        </span>
                        <h3 className="text-sm font-semibold text-slate-200">{view.name}</h3>
                      </div>
                      {view.comment && <p className="text-xs text-slate-400 mb-2">{view.comment}</p>}
                      <pre className="text-xs text-slate-300 bg-[#0f1117] rounded-lg p-3 overflow-auto font-mono">
                        {view.query}
                      </pre>
                    </div>
                  ))}

                  {/* Functions */}
                  {schema?.functions?.map((fn) => (
                    <div key={fn.id} className="bg-[#12141a] rounded-xl border border-[#2d3139] p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-[10px] uppercase font-bold tracking-wider bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded">
                          Function
                        </span>
                        <h3 className="text-sm font-semibold text-slate-200">{fn.name}</h3>
                        <span className="text-[10px] text-slate-500">→ {fn.returnType}</span>
                      </div>
                      {fn.comment && <p className="text-xs text-slate-400 mb-2">{fn.comment}</p>}
                      <pre className="text-xs text-slate-300 bg-[#0f1117] rounded-lg p-3 overflow-auto font-mono">
                        {fn.body}
                      </pre>
                    </div>
                  ))}

                  {/* Stored Procedures */}
                  {schema?.storedProcedures?.map((proc) => (
                    <div key={proc.id} className="bg-[#12141a] rounded-xl border border-[#2d3139] p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-[10px] uppercase font-bold tracking-wider bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded">
                          Stored Procedure
                        </span>
                        <h3 className="text-sm font-semibold text-slate-200">{proc.name}</h3>
                      </div>
                      {proc.comment && <p className="text-xs text-slate-400 mb-2">{proc.comment}</p>}
                      {proc.parameters.length > 0 && (
                        <div className="flex gap-2 flex-wrap mb-2">
                          {proc.parameters.map((p, i) => (
                            <span key={i} className="text-[10px] bg-[#1a1d24] text-slate-400 px-2 py-0.5 rounded font-mono">
                              {p.direction} {p.name}: {p.type}
                            </span>
                          ))}
                        </div>
                      )}
                      <pre className="text-xs text-slate-300 bg-[#0f1117] rounded-lg p-3 overflow-auto font-mono">
                        {proc.body}
                      </pre>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {activeTab === 'triggers' && (
            <div className="flex-1 overflow-auto p-6 space-y-4">
              {!schema?.triggers?.length ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-4">
                  <p className="text-sm">No triggers in this schema</p>
                </div>
              ) : (
                schema.triggers.map((trigger) => (
                  <div key={trigger.id} className="bg-[#12141a] rounded-xl border border-[#2d3139] p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[10px] uppercase font-bold tracking-wider bg-red-500/10 text-red-400 px-2 py-0.5 rounded">
                        Trigger
                      </span>
                      <h3 className="text-sm font-semibold text-slate-200">{trigger.name}</h3>
                    </div>
                    <div className="flex gap-2 flex-wrap mb-2">
                      <span className="text-[10px] bg-[#1a1d24] text-slate-400 px-2 py-0.5 rounded font-mono">
                        {trigger.timing} {trigger.event}
                      </span>
                      <span className="text-[10px] bg-[#1a1d24] text-slate-400 px-2 py-0.5 rounded font-mono">
                        ON {trigger.tableName}
                      </span>
                      <span className="text-[10px] bg-[#1a1d24] text-slate-400 px-2 py-0.5 rounded font-mono">
                        {trigger.forEachRow !== false ? 'FOR EACH ROW' : 'FOR EACH STATEMENT'}
                      </span>
                    </div>
                    {trigger.comment && <p className="text-xs text-slate-400 mb-2">{trigger.comment}</p>}
                    <pre className="text-xs text-slate-300 bg-[#0f1117] rounded-lg p-3 overflow-auto font-mono">
                      {trigger.body}
                    </pre>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <TableInspector />
      </div>

      {/* Dynamic Status Bar */}
      <div className="h-10 border-t border-surface-700 bg-[#0f1117] flex items-center justify-between px-4 text-xs text-slate-400 select-none relative z-10 w-full">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>
            <span>AI Engine: LangGraph Pipeline v2.0</span>
          </div>
          {schema && (
            <span>
              Schema: <span className="text-slate-200 font-medium">{schema.name}</span>
              {' '}• Dialect: <span className="text-slate-200 font-medium">{schema.dialect}</span>
            </span>
          )}
        </div>
        
        <div className="flex items-center gap-4">
          {schema ? (
            <span>
              Tables: <span className="text-slate-200 font-medium">{tableCount}</span>
              {' | '}Relations: <span className="text-slate-200 font-medium">{relationCount}</span>
              {' | '}FKs: <span className="text-slate-200 font-medium">{fkCount}</span>
              {' | '}Indexes: <span className="text-slate-200 font-medium">{indexCount}</span>
              {viewCount > 0 && <>{' | '}Views: <span className="text-slate-200 font-medium">{viewCount}</span></>}
              {triggerCount > 0 && <>{' | '}Triggers: <span className="text-slate-200 font-medium">{triggerCount}</span></>}
            </span>
          ) : (
            <span className="text-slate-500">No schema loaded</span>
          )}
        </div>
      </div>
    </div>
  );
};

export default SchemaVisualizer;
