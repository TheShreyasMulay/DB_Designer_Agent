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
import { ThemeToggle } from './ThemeToggle';
import {
  useSchemaStore,
  useActiveTab,
  useSearchQuery,
  useSchema,
  useCompiledSQL,
  useCompiledMermaid,
  useAgentTrace,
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
  const agentTrace = useAgentTrace();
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

  const navItems: { label: string; tab: WorkspaceTab; badge?: number }[] = [
    { label: 'Explorer', tab: 'diagram' },
    { label: 'Queries', tab: 'queries' },
    { label: 'Relationships', tab: 'relationships' },
    { label: 'Agents', tab: 'agents', badge: agentTrace.length || undefined },
  ];

  return (
    <>
      <header className="bg-[#f4f9ff]/95 dark:bg-[#0c0f16]/95 border-b border-sky-200/80 dark:border-slate-800/90 font-sans relative z-30 backdrop-blur transition-colors">
        <div className="w-full px-4 sm:px-6">
          <div className="flex h-16 items-center justify-between gap-4">
            {/* Logo */}
            <div
              className="flex items-center gap-2.5 min-w-[200px] cursor-pointer hover:opacity-85 transition-opacity"
              onClick={() => navigate('/')}
            >
              <div className="bg-gradient-to-br from-blue-600 to-indigo-600 p-1.5 rounded-xl shadow-sm shadow-blue-500/20">
                <Database className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="text-base font-bold text-slate-900 dark:text-white tracking-tight block leading-none">
                  DBArchitect
                </span>
                <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 tracking-wider uppercase">
                  Multi-Agent Studio
                </span>
              </div>
            </div>

            {/* Search Bar */}
            <div className="flex-1 max-w-sm hidden md:block">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Search className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-8 py-1.5 bg-sky-100/70 dark:bg-[#161a23] border border-sky-200/80 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-colors"
                  placeholder="Search tables or fields..."
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Navigation Links */}
            <nav className="hidden lg:flex items-center gap-5">
              {navItems.map((item) => {
                const isActive = activeTab === item.tab;
                return (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => setActiveTab(item.tab)}
                    className={`text-sm font-medium py-5 transition-colors border-b-2 flex items-center gap-1.5 cursor-pointer ${
                      isActive
                        ? 'text-blue-600 dark:text-blue-400 border-blue-600 dark:border-blue-400'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border-transparent'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.badge !== undefined && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-mono">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowHistory(true)}
                className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 py-5 border-b-2 border-transparent outline-none cursor-pointer"
              >
                History
              </button>
            </nav>

            {/* Right Actions */}
            <div className="flex items-center gap-2.5">
              <ThemeToggle />

              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="inline-flex items-center justify-center h-9 w-9 rounded-xl border border-sky-200/90 dark:border-slate-700/80 bg-sky-100/80 dark:bg-slate-800/75 text-slate-600 dark:text-slate-300 hover:bg-sky-200/75 dark:hover:bg-slate-700/80 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer"
                title="Settings & Engine Status"
              >
                <Settings className="w-4 h-4" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  disabled={!schema}
                  onClick={() => setShowExportMenu(!showExportMenu)}
                  className="btn-primary h-9 px-3.5 py-0 text-xs sm:text-sm"
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">Export</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {showExportMenu && schema && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowExportMenu(false)} />
                    <div className="absolute right-0 mt-2 w-52 bg-white dark:bg-[#161a23] border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl z-20 py-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          downloadFile(compiledSQL, `${safeBaseName}_schema.sql`, 'text/sql');
                          setShowExportMenu(false);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <FileCode className="w-4 h-4 text-blue-500" />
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
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <FileImage className="w-4 h-4 text-purple-500" />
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
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <FileJson className="w-4 h-4 text-emerald-500" />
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
                    className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/30 font-medium hover:bg-amber-500/25 transition cursor-pointer"
                    title={userEmail}
                  >
                    <User className="w-4 h-4" />
                  </button>
                  {showUserMenu && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setShowUserMenu(false)} />
                      <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#161a23] border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-2 z-20">
                        <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800">
                          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Signed in as</p>
                          <p className="text-xs text-slate-800 dark:text-slate-200 truncate mt-0.5">{userEmail}</p>
                        </div>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 transition mt-1 cursor-pointer"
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
          <div className="w-full max-w-md bg-white dark:bg-[#121620] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-fade-in">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Settings className="w-5 h-5 text-blue-500" />
                Workspace Settings
              </h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5 text-sm">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Target SQL Dialect
                </label>
                <select
                  value={selectedDialect}
                  onChange={(e) => setSelectedDialect(e.target.value as SQLDialect)}
                  className="w-full bg-slate-50 dark:bg-[#171b24] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500"
                >
                  <option value="postgresql">PostgreSQL</option>
                  <option value="mysql">MySQL</option>
                  <option value="sqlite">SQLite</option>
                  <option value="sqlserver">SQL Server</option>
                </select>
              </div>

              <div className="bg-slate-50 dark:bg-[#171b24] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Backend Status
                  </span>
                  <button
                    type="button"
                    onClick={fetchHealth}
                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Refresh
                  </button>
                </div>

                {healthLoading ? (
                  <div className="flex items-center gap-2 text-slate-500 text-xs py-2">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                    Checking backend...
                  </div>
                ) : healthError ? (
                  <div className="flex items-center gap-2 text-red-500 text-xs">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{healthError}</span>
                  </div>
                ) : health ? (
                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">API</span>
                      <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {health.status} (v{health.version})
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Database</span>
                      <span className={health.database === 'connected' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'}>
                        {health.database || 'connected'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">AI Provider</span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">{health.ai_provider}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Pipeline</span>
                      <span className="font-mono text-slate-500 dark:text-slate-400 truncate max-w-[200px]">{health.pipeline}</span>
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
