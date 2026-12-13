import {
  Database,
  Settings,
  Search,
  Download,
  User,
  LogOut,
  X,
  FileCode,
  FileImage,
  FileJson,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { HistoryModal } from '../HistoryModal';
import {
  useSchemaStore,
  useActiveTab,
  useSearchQuery,
  useSchema,
  useCompiledSQL,
  useCompiledMermaid,
  type WorkspaceTab,
} from '../../store/schemaStore';
import { api } from '../../services/api';
import type { SQLDialect } from '../../engine/types';

export const Header = () => {
  const { isLoggedIn, logout } = useAuth();
  const navigate = useNavigate();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const [health, setHealth] = useState<{
    status: string;
    database?: string;
    version: string;
    ai_provider: string;
    pipeline: string;
  } | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState<string | null>(null);

  const activeTab = useActiveTab();
  const setActiveTab = useSchemaStore((s) => s.setActiveTab);
  const searchQuery = useSearchQuery();
  const setSearchQuery = useSchemaStore((s) => s.setSearchQuery);
  const schema = useSchema();
  const compiledSQL = useCompiledSQL();
  const compiledMermaid = useCompiledMermaid();
  const selectedDialect = useSchemaStore((s) => s.selectedDialect);
  const setSelectedDialect = useSchemaStore((s) => s.setSelectedDialect);

  const userEmail = localStorage.getItem('userEmail') || 'User';

  const fetchHealth = async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const data = await api.healthCheck();
      setHealth(data);
    } catch (err) {
      setHealthError(err instanceof Error ? err.message : 'Backend unreachable');
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    if (showSettings) {
      fetchHealth();
    }
  }, [showSettings]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const safeBaseName = (schema?.name || 'schema').toLowerCase().replace(/[^a-z0-9]+/g, '_');

  const navItems: { label: string; tab: WorkspaceTab }[] = [
    { label: 'Explorer', tab: 'diagram' },
    { label: 'Queries', tab: 'queries' },
    { label: 'Relationships', tab: 'relationships' },
  ];

  return (
    <>
    <header className="bg-[#0f1117] border-b border-surface-700 font-sans relative z-30">
      <div className="w-full px-4 sm:px-6 lg:px-6">
        <div className="flex h-16 items-center justify-between gap-6">
          {/* Logo */}
          <div className="flex items-center gap-3 min-w-[220px] cursor-pointer hover:opacity-80" onClick={() => navigate('/')}>
            <div className="bg-blue-500 p-1.5 rounded-lg">
              <Database className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold text-white tracking-tight">
              Database Architect
            </span>
          </div>

          {/* Search Bar */}
          <div className="flex-1 max-w-md hidden md:block">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-slate-400" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-8 py-2 bg-[#1a1d24] border border-[#2d3139] rounded-lg text-sm text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="Search tables or fields..."
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-white"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6">
            {navItems.map((item) => {
              const isActive = activeTab === item.tab;
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => setActiveTab(item.tab)}
                  className={`text-sm font-medium py-5 transition-colors border-b-2 ${
                    isActive
                      ? 'text-blue-500 border-blue-500'
                      : 'text-slate-400 hover:text-slate-200 border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="text-sm font-medium text-slate-400 hover:text-slate-200 py-5 border-b-2 border-transparent outline-none"
            >
              History
            </button>
          </nav>

          <div className="hidden lg:block w-px h-6 bg-surface-600 mx-2"></div>

          {/* Right Actions */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-[#1a1d24]"
              title="Settings & Engine Status"
            >
              <Settings className="w-5 h-5" />
            </button>

            <div className="relative">
              <button
                type="button"
                disabled={!schema}
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Export</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {showExportMenu && schema && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowExportMenu(false)} />
                  <div className="absolute right-0 mt-2 w-52 bg-[#1a1d24] border border-[#2d3139] rounded-xl shadow-2xl z-20 py-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        downloadFile(compiledSQL, `${safeBaseName}_schema.sql`, 'text/sql');
                        setShowExportMenu(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-200 hover:bg-[#232730]"
                    >
                      <FileCode className="w-4 h-4 text-blue-400" />
                      <div>
                        <div className="font-medium">SQL DDL (.sql)</div>
                        <div className="text-[11px] text-slate-500">{schema.dialect}</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadFile(compiledMermaid, `${safeBaseName}_diagram.mmd`, 'text/plain');
                        setShowExportMenu(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-200 hover:bg-[#232730]"
                    >
                      <FileImage className="w-4 h-4 text-purple-400" />
                      <div>
                        <div className="font-medium">Mermaid ER (.mmd)</div>
                        <div className="text-[11px] text-slate-500">Diagram source</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadFile(JSON.stringify(schema, null, 2), `${safeBaseName}_schema.json`, 'application/json');
                        setShowExportMenu(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-200 hover:bg-[#232730]"
                    >
                      <FileJson className="w-4 h-4 text-emerald-400" />
                      <div>
                        <div className="font-medium">Schema JSON (.json)</div>
                        <div className="text-[11px] text-slate-500">Full IR definition</div>
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>

            {isLoggedIn && (
              <div className="relative">
                <button 
                  type="button"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="w-8 h-8 rounded-full bg-amber-600/20 text-amber-500 flex items-center justify-center border border-amber-600/30 font-medium hover:bg-amber-600/30 transition"
                  title={userEmail}
                >
                  <User className="w-4 h-4" />
                </button>
                {showUserMenu && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowUserMenu(false)} />
                    <div className="absolute right-0 mt-2 w-56 bg-[#1a1d24] border border-slate-700 rounded-lg shadow-lg py-2 z-20">
                      <div className="px-4 py-2 border-b border-slate-700/70">
                        <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Signed in as</p>
                        <p className="text-xs text-slate-200 truncate mt-0.5">{userEmail}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full px-4 py-2 text-sm text-slate-300 hover:text-white hover:bg-slate-700/50 flex items-center gap-2 transition mt-1"
                      >
                        <LogOut className="w-4 h-4" />
                        Logout
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
    
    <HistoryModal isOpen={showHistory} onClose={() => setShowHistory(false)} />

    {showSettings && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
        <div className="w-full max-w-md bg-[#12141a] border border-[#2d3139] rounded-xl shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-[#2d3139]">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Settings className="w-5 h-5 text-blue-500" />
              Workspace Settings
            </h2>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="p-1 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 space-y-5 text-sm">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Target SQL Dialect
              </label>
              <select
                value={selectedDialect}
                onChange={(e) => setSelectedDialect(e.target.value as SQLDialect)}
                className="w-full bg-[#1a1d24] text-slate-200 border border-[#2d3139] rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500"
              >
                <option value="postgresql">PostgreSQL</option>
                <option value="mysql">MySQL</option>
                <option value="sqlite">SQLite</option>
                <option value="sqlserver">SQL Server</option>
              </select>
            </div>

            <div className="bg-[#1a1d24] border border-[#2d3139] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Backend Status
                </span>
                <button
                  type="button"
                  onClick={fetchHealth}
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  Refresh
                </button>
              </div>

              {healthLoading ? (
                <div className="flex items-center gap-2 text-slate-400 text-xs py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                  Checking backend...
                </div>
              ) : healthError ? (
                <div className="flex items-center gap-2 text-red-400 text-xs">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{healthError}</span>
                </div>
              ) : health ? (
                <div className="space-y-1.5 text-xs text-slate-300">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">API</span>
                    <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {health.status} (v{health.version})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Database</span>
                    <span className={health.database === 'connected' ? 'text-emerald-400' : 'text-amber-400'}>
                      {health.database || 'connected'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">AI Provider</span>
                    <span className="font-mono text-slate-200">{health.ai_provider}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Endpoint</span>
                    <span className="font-mono text-slate-400 truncate max-w-[200px]">{api.getBaseUrl()}</span>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  );
};

export default Header;
