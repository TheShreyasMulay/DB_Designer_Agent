import { useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  GitFork,
  Layers,
  Network,
  ShieldCheck,
  Sparkles,
  Terminal,
  Workflow,
  X,
  Zap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ThemeToggle } from '../components/common/ThemeToggle';

interface ShowcasePreset {
  id: string;
  label: string;
  prompt: string;
  agents: { name: string; role: string; tables: string[]; ms: string }[];
  sql: string;
}

const SHOWCASE_PRESETS: ShowcasePreset[] = [
  {
    id: 'ecommerce',
    label: 'E-Commerce',
    prompt: 'Multi-vendor marketplace with users, products, orders, payments, and audit logs.',
    agents: [
      { name: 'Identity Agent', role: 'Auth & RBAC', tables: ['users', 'roles'], ms: '180ms' },
      { name: 'Catalog Agent', role: 'Inventory', tables: ['categories', 'products'], ms: '210ms' },
      { name: 'Commerce Agent', role: 'Checkout', tables: ['orders', 'order_items', 'payments'], ms: '240ms' },
      { name: 'Integration Agent', role: 'FKs & Views', tables: ['vw_order_totals', 'trg_updated_at'], ms: '120ms' },
    ],
    sql: `CREATE TABLE "orders" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "status" VARCHAR(32) NOT NULL DEFAULT 'pending',
  "total_amount" DECIMAL(12, 2) NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "pk_orders" PRIMARY KEY ("id")
);

ALTER TABLE "orders"
  ADD CONSTRAINT "fk_orders_user"
  FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE;`,
  },
  {
    id: 'healthcare',
    label: 'Healthcare SaaS',
    prompt: 'Hospital EHR platform with patients, doctors, appointments, and medical billing.',
    agents: [
      { name: 'Identity Agent', role: 'Clinician Auth', tables: ['users', 'roles'], ms: '165ms' },
      { name: 'Clinical Care Agent', role: 'EHR Core', tables: ['patients', 'doctors', 'appointments'], ms: '230ms' },
      { name: 'Billing Agent', role: 'Claims', tables: ['invoices', 'payments'], ms: '195ms' },
      { name: 'Validation Agent', role: '3NF & Indexes', tables: ['idx_appointments_patient_id'], ms: '95ms' },
    ],
    sql: `CREATE TABLE "appointments" (
  "id" SERIAL NOT NULL,
  "patient_id" INTEGER NOT NULL,
  "doctor_id" INTEGER NOT NULL,
  "scheduled_at" TIMESTAMPTZ NOT NULL,
  "status" VARCHAR(32) NOT NULL DEFAULT 'scheduled',
  CONSTRAINT "pk_appointments" PRIMARY KEY ("id")
);`,
  },
  {
    id: 'fintech',
    label: 'FinTech Ledger',
    prompt: 'Digital banking core with accounts, cards, double-entry transactions, and audit trails.',
    agents: [
      { name: 'Identity Agent', role: 'KYC & Auth', tables: ['users', 'roles'], ms: '170ms' },
      { name: 'Ledger Agent', role: 'Core Banking', tables: ['accounts', 'transactions', 'cards'], ms: '225ms' },
      { name: 'Observability Agent', role: 'Compliance', tables: ['audit_logs', 'notifications'], ms: '150ms' },
      { name: 'Integration Agent', role: 'Constraints', tables: ['chk_positive_balance'], ms: '90ms' },
    ],
    sql: `CREATE TABLE "transactions" (
  "id" SERIAL NOT NULL,
  "account_id" INTEGER NOT NULL,
  "amount" DECIMAL(14, 2) NOT NULL,
  "tx_type" VARCHAR(20) NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "pk_transactions" PRIMARY KEY ("id")
);`,
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const [showDemo, setShowDemo] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string>('ecommerce');

  const activePreset = SHOWCASE_PRESETS.find((p) => p.id === activePresetId) || SHOWCASE_PRESETS[0];

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#dcecff] via-[#e7f2ff] to-[#f1f7ff] text-slate-800 dark:bg-none dark:bg-[#07090f] dark:text-slate-200 transition-colors duration-200 selection:bg-blue-500/30">
      {/* Subtle Background Mesh */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div
          className="absolute inset-0 opacity-55 dark:opacity-25"
          style={{
            backgroundImage: 'radial-gradient(var(--dot-grid) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[920px] h-[440px] rounded-full bg-gradient-to-r from-sky-400/25 via-blue-400/20 to-indigo-400/20 blur-3xl" />
      </div>

      {/* Navigation */}
      <nav className="sticky top-0 z-40 border-b border-sky-200/90 dark:border-slate-800/80 bg-white/80 dark:bg-[#07090f]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex justify-between items-center gap-4">
          <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => navigate('/')}>
            <div className="p-2 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                DBArchitect
              </span>
              <span className="ml-1.5 text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                Multi-Agent
              </span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a href="#architecture" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              Agentic Pipeline
            </a>
            <a href="#features" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              Capabilities
            </a>
            <a href="#dialects" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              SQL Dialects
            </a>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="inline-flex items-center justify-center h-9 px-4 rounded-xl border border-sky-200/90 dark:border-slate-700/80 bg-sky-100/90 dark:bg-slate-800/75 hover:bg-sky-200/80 dark:hover:bg-slate-700/80 text-sm font-medium text-sky-900 dark:text-slate-200 transition-all cursor-pointer"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="btn-primary h-9 px-4 py-0 text-sm"
            >
              Launch Studio
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-16 pb-20 sm:pt-20 sm:pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 text-xs font-semibold tracking-wide uppercase mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              LangGraph Multi-Agent Database Architecture
            </div>

            <h1 className="text-4xl sm:text-6xl lg:text-[64px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08] mb-6">
              Break Complex Prompts Into{' '}
              <span className="bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-500 dark:from-blue-400 dark:via-indigo-400 dark:to-cyan-400 bg-clip-text text-transparent">
                Production Schemas
              </span>
            </h1>

            <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto mb-9 leading-relaxed">
              Instead of a single fragile LLM pass, DBArchitect decomposes your prompt into bounded domains, dispatches specialized Domain Architect Agents in parallel, and synthesizes validated ER diagrams & multi-dialect SQL DDL.
            </p>

            <div className="flex flex-col sm:flex-row gap-3.5 justify-center items-center mb-14">
              <button
                type="button"
                onClick={() => navigate('/app')}
                className="btn-primary h-12 px-7 py-0 text-base w-full sm:w-auto"
              >
                <Zap className="w-4 h-4 fill-white" />
                Start Designing Free
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowDemo(true)}
                className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl border border-sky-200 dark:border-slate-700/80 bg-white/85 dark:bg-slate-800/75 hover:bg-sky-100/80 dark:hover:bg-slate-700/80 text-sky-950 dark:text-slate-200 font-medium text-base transition-all shadow-sm cursor-pointer w-full sm:w-auto"
              >
                <Terminal className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Inspect Sample Output
              </button>
            </div>
          </div>

          {/* Interactive Hero Studio Showcase */}
          <div className="max-w-6xl mx-auto rounded-2xl border border-sky-200/90 dark:border-slate-800 bg-white/95 dark:bg-[#0d1017]/95 shadow-2xl shadow-sky-900/10 dark:shadow-black/50 overflow-hidden backdrop-blur">
            {/* Window Chrome */}
            <div className="px-4 py-3 border-b border-sky-200/80 dark:border-slate-800 bg-[#e6f1fe]/90 dark:bg-[#121620] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-rose-400/80" />
                <span className="w-3 h-3 rounded-full bg-amber-400/80" />
                <span className="w-3 h-3 rounded-full bg-emerald-400/80" />
                <span className="ml-2 text-xs font-mono text-slate-500 dark:text-slate-400">
                  langgraph-multi-agent-studio
                </span>
              </div>

              {/* Domain Preset Switcher */}
              <div className="flex items-center gap-1 bg-white dark:bg-[#090b10] p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                {SHOWCASE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setActivePresetId(preset.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      activePresetId === preset.id
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive Body */}
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
              {/* Left: Decomposed Agent Tasks */}
              <div className="lg:col-span-6 p-5 sm:p-6 space-y-4">
                <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1 flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5" />
                    User Prompt → Query Decomposer Agent
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-200 font-medium">
                    "{activePreset.prompt}"
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Parallel Subtask Assignment ({activePreset.agents.length} Agents)
                  </div>
                  {activePreset.agents.map((agent, idx) => (
                    <div
                      key={agent.name}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131823]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-xs font-bold flex-shrink-0">
                          {idx + 1}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {agent.name}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {agent.role}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            {agent.tables.map((tbl) => (
                              <span
                                key={tbl}
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400"
                              >
                                {tbl}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 flex-shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {agent.ms}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Live DDL Preview */}
              <div className="lg:col-span-6 p-5 sm:p-6 bg-slate-900 text-slate-200 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Code2 className="w-4 h-4 text-emerald-400" />
                      Compiled PostgreSQL DDL
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/20">
                      3NF Verified
                    </span>
                  </div>
                  <pre className="text-xs sm:text-[13px] leading-relaxed font-mono text-sky-200 bg-[#070a10] border border-slate-800 rounded-xl p-4 overflow-x-auto">
                    {activePreset.sql}
                  </pre>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span>Includes ER Diagram + Views + Triggers</span>
                  <button
                    type="button"
                    onClick={() => navigate('/app')}
                    className="text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    Open in Studio <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Agent Architecture Section */}
      <section id="architecture" className="py-20 border-t border-sky-200/80 dark:border-slate-800/80 bg-gradient-to-br from-sky-100/70 via-[#eaf4ff] to-indigo-100/50 dark:bg-none dark:bg-[#0a0d14]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">
              How Our Agentic Architecture Works
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white mt-3">
              Divide, Specialize, and Synthesize
            </h2>
            <p className="text-slate-600 dark:text-slate-400 mt-3">
              Every user query passes through a coordinated LangGraph state machine where specialized agents own distinct parts of your data model.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                icon: <Workflow className="w-6 h-6" />,
                badgeStyle: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
                accentBorder: 'hover:border-sky-400/60',
                title: 'Query Decomposer',
                desc: 'Coordinator agent analyzes requirements and partitions the system into disjoint bounded contexts (Auth, Catalog, Billing, Audit).',
              },
              {
                step: '02',
                icon: <Cpu className="w-6 h-6" />,
                badgeStyle: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
                accentBorder: 'hover:border-indigo-400/60',
                title: 'Parallel Domain Agents',
                desc: 'Dedicated Domain Architect Agents work concurrently on their assigned domain to design 3NF tables, keys, and constraints.',
              },
              {
                step: '03',
                icon: <GitFork className="w-6 h-6" />,
                badgeStyle: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
                accentBorder: 'hover:border-cyan-400/60',
                title: 'Integration Architect',
                desc: 'Connects cross-domain foreign keys, generates 1:1 / 1:N / N:M relationships, dashboard views, triggers, and procedures.',
              },
              {
                step: '04',
                icon: <ShieldCheck className="w-6 h-6" />,
                badgeStyle: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
                accentBorder: 'hover:border-emerald-400/60',
                title: 'Validation & Repair QA',
                desc: 'Normalizes types, enforces PKs and audit columns, auto-indexes every FK, and verifies referential integrity before compiling.',
              },
            ].map((stage) => (
              <div
                key={stage.step}
                className={`p-6 rounded-2xl border border-sky-200/80 dark:border-slate-800 bg-white/95 dark:bg-[#0f131c] shadow-sm hover:shadow-md ${stage.accentBorder} transition-all`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className={`p-2.5 rounded-xl ${stage.badgeStyle}`}>
                    {stage.icon}
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-400 dark:text-slate-500">
                    STAGE {stage.step}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                  {stage.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {stage.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="features" className="py-20 border-t border-slate-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
              Built for Engineers & Architects
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white mt-3">
              Visual Modeling Meets Clean DDL
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: <Network className="w-6 h-6" />,
                title: 'Interactive Mermaid ER Diagrams',
                desc: 'Zoom, pan, search tables/fields, and export crisp SVG or .mmd diagrams that update live as you edit.',
              },
              {
                icon: <Layers className="w-6 h-6" />,
                title: 'Table & Relationship Inspectors',
                desc: 'Click any entity to inspect PK/FK/UK columns and indexes, add columns, or change relationship cardinalities.',
              },
              {
                icon: <Sparkles className="w-6 h-6" />,
                title: 'Iterative AI Refinement',
                desc: 'Switch to Refine mode anytime to ask the agents to add tables, soft deletes, or indexes to your current schema.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="p-6 rounded-2xl border border-sky-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#0f131c] shadow-sm"
              >
                <div className="p-2.5 w-fit rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 mb-4">
                  {item.icon}
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dialects Bar */}
      <section id="dialects" className="py-16 border-t border-sky-200/80 dark:border-slate-800/80 bg-[#e4f0fe]/70 dark:bg-[#0a0d14]/70">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-6">
            Dialect-Aware Compilation Targets
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { name: 'PostgreSQL', note: 'ENUMs, JSONB, PL/pgSQL' },
              { name: 'MySQL', note: 'InnoDB, AUTO_INCREMENT' },
              { name: 'SQLite', note: 'Inline CHECKs, Lightweight' },
              { name: 'SQL Server', note: 'IDENTITY, T-SQL Triggers' },
            ].map((d) => (
              <div
                key={d.name}
                className="p-4 rounded-xl border border-sky-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#0f131c]"
              >
                <div className="font-bold text-slate-900 dark:text-white">{d.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{d.note}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 border-t border-slate-200 dark:border-slate-800/80">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="p-8 sm:p-12 rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-2xl shadow-blue-600/20">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Ready to architect your data layer?
            </h2>
            <p className="text-blue-100 text-base sm:text-lg max-w-xl mx-auto mb-8">
              Describe your application once, inspect how specialized agents decompose it, and export production SQL in seconds.
            </p>
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-white text-slate-900 font-bold hover:bg-blue-50 transition-colors cursor-pointer shadow-lg"
            >
              Launch Database Studio
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800/80 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-blue-500" />
            <span>© 2026 DBArchitect AI • Multi-Agent Schema Studio</span>
          </div>
          <div className="flex items-center gap-6">
            <a
              href="https://github.com/TheShreyasMulay/DB_Designer_Agent"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              GitHub
            </a>
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Studio
            </button>
          </div>
        </div>
      </footer>

      {/* Sample Output Modal */}
      {showDemo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-fade-in">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Multi-Agent Pipeline Preview
              </h3>
              <button
                type="button"
                onClick={() => setShowDemo(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b0e14] p-4">
                <div className="text-xs text-blue-600 dark:text-blue-400 font-bold uppercase mb-1">
                  Decomposed Subtasks
                </div>
                <p className="text-slate-700 dark:text-slate-300">
                  1. Identity Agent → <code className="font-mono">users, roles</code> • 2. Catalog Agent →{' '}
                  <code className="font-mono">categories, products</code> • 3. Commerce Agent →{' '}
                  <code className="font-mono">orders, order_items, payments</code>
                </p>
              </div>
              <pre className="bg-slate-900 text-emerald-300 rounded-xl p-4 font-mono text-xs overflow-x-auto border border-slate-800">
                {activePreset.sql}
              </pre>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDemo(false)}
                  className="btn-secondary text-sm py-2"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/app')}
                  className="btn-primary text-sm py-2"
                >
                  Try in Studio <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
