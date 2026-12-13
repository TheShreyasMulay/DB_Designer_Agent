import { useState } from 'react';
import { Loader2, Sparkles, Zap, ChevronDown, Lightbulb, Wand2 } from 'lucide-react';
import { useSchemaStore } from '../../store/schemaStore';
import { api } from '../../services/api';
import type { SQLDialect } from '../../engine/types';

const DIALECT_OPTIONS: { value: SQLDialect; label: string }[] = [
  { value: 'postgresql', label: 'PostgreSQL' },
  { value: 'mysql', label: 'MySQL' },
  { value: 'sqlite', label: 'SQLite' },
  { value: 'sqlserver', label: 'SQL Server' },
];

const COMPLEXITY_OPTIONS = [
  { value: 'simple', label: 'Simple', desc: '8-12 tables' },
  { value: 'standard', label: 'Standard', desc: '12-20 tables' },
  { value: 'enterprise', label: 'Enterprise', desc: '20-35 tables' },
] as const;

const EXAMPLE_PROMPTS = [
  "E-commerce platform with users, products, orders, reviews, payments, and inventory management",
  "Hospital management system with patients, doctors, appointments, prescriptions, billing, and lab results",
  "Social media platform with users, posts, comments, likes, followers, messages, and notifications",
  "Learning management system with courses, students, instructors, enrollments, assignments, and grades",
  "Banking system with accounts, transactions, loans, cards, branches, and customer KYC",
];

export const PromptInput = () => {
  const schema = useSchemaStore((state) => state.schema);
  const userPrompt = useSchemaStore((state) => state.userPrompt);
  const setUserPrompt = useSchemaStore((state) => state.setUserPrompt);
  const setSchema = useSchemaStore((state) => state.setSchema);
  const isGenerating = useSchemaStore((state) => state.isGenerating);
  const setGenerating = useSchemaStore((state) => state.setGenerating);
  const setError = useSchemaStore((state) => state.setError);
  const setWarnings = useSchemaStore((state) => state.setWarnings);
  const setAgentTrace = useSchemaStore((state) => state.setAgentTrace);
  const selectedDialect = useSchemaStore((state) => state.selectedDialect);
  const setSelectedDialect = useSchemaStore((state) => state.setSelectedDialect);

  const [complexity, setComplexity] = useState<'simple' | 'standard' | 'enterprise'>('standard');
  const [showExamples, setShowExamples] = useState(false);
  const [mode, setMode] = useState<'generate' | 'refine'>('generate');
  const [refinementText, setRefinementText] = useState('');

  const activeText = mode === 'refine' && schema ? refinementText : userPrompt;

  const handleGenerate = async () => {
    if (mode === 'refine' && schema) {
      if (!refinementText.trim()) {
        setError('Please enter how you want to modify the current schema');
        return;
      }
      setGenerating(true);
      setError(null);
      setWarnings([]);
      try {
        const result = await api.refineSchemaWithWarnings(schema, refinementText);
        setSchema(result.schema);
        setWarnings(result.warnings);
        if (result.agentTrace.length) {
          setAgentTrace(result.agentTrace);
        }
        setRefinementText('');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to refine schema');
      } finally {
        setGenerating(false);
      }
      return;
    }

    if (!userPrompt.trim()) {
      setError('Please enter a description of your application');
      return;
    }

    setGenerating(true);
    setError(null);
    setWarnings([]);

    try {
      const result = await api.generateSchemaWithWarnings(
        userPrompt,
        selectedDialect,
        undefined,
        complexity,
      );
      setSchema(result.schema);
      setWarnings(result.warnings);
      setAgentTrace(result.agentTrace);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate schema');
    } finally {
      setGenerating(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !isGenerating && activeText.trim()) {
      e.preventDefault();
      handleGenerate();
    }
  };

  const handleExampleClick = (example: string) => {
    setMode('generate');
    setUserPrompt(example);
    setShowExamples(false);
  };

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-xs font-bold text-blue-600 dark:text-blue-400 tracking-widest uppercase">
            Multi-Agent Prompt
          </h2>
        </div>

        {schema && (
          <div className="flex bg-slate-100 dark:bg-[#171b24] border border-slate-200 dark:border-slate-800 rounded-lg p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setMode('generate')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                mode === 'generate'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              New
            </button>
            <button
              type="button"
              onClick={() => setMode('refine')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                mode === 'refine'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Refine
            </button>
          </div>
        )}
      </div>

      {/* Dialect & Complexity Selectors */}
      <div className="flex items-center gap-3 mb-3">
        <div className="flex-1">
          <label className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold mb-1 block">
            Database
          </label>
          <div className="relative">
            <select
              value={selectedDialect}
              onChange={(e) => setSelectedDialect(e.target.value as SQLDialect)}
              className="w-full bg-slate-50 dark:bg-[#171b24] text-slate-800 dark:text-slate-200 text-xs sm:text-sm border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 appearance-none cursor-pointer hover:border-blue-500/50 transition-colors focus:outline-none focus:border-blue-500"
              disabled={isGenerating}
            >
              {DIALECT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="flex-1">
          <label className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold mb-1 block">
            Complexity
          </label>
          <div className="relative">
            <select
              value={complexity}
              onChange={(e) => setComplexity(e.target.value as typeof complexity)}
              className="w-full bg-slate-50 dark:bg-[#171b24] text-slate-800 dark:text-slate-200 text-xs sm:text-sm border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 appearance-none cursor-pointer hover:border-blue-500/50 transition-colors focus:outline-none focus:border-blue-500"
              disabled={isGenerating || (mode === 'refine' && !!schema)}
            >
              {COMPLEXITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} ({opt.desc})
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Prompt Input */}
      <div className="bg-slate-50 dark:bg-[#141822] rounded-2xl border border-blue-500/30 p-3.5 shadow-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15 transition-all">
        <textarea
          value={activeText}
          onChange={(e) =>
            mode === 'refine' && schema
              ? setRefinementText(e.target.value)
              : setUserPrompt(e.target.value)
          }
          onKeyDown={handleKeyDown}
          placeholder={
            mode === 'refine' && schema
              ? "Describe changes to the current schema, e.g.: 'Add an audit_logs table and soft-delete deleted_at to users'"
              : "Describe your application. Our Coordinator Agent will split it into bounded domains and dispatch specialized agents..."
          }
          className="w-full h-28 bg-transparent text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 resize-none focus:outline-none leading-relaxed"
          disabled={isGenerating}
        />

        <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => setShowExamples(!showExamples)}
            className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors text-xs font-medium cursor-pointer"
            title="Show example prompts"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Examples</span>
          </button>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating || !activeText.trim()}
            className="btn-primary text-xs sm:text-sm px-4 py-2"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {mode === 'refine' && schema ? 'Refining...' : 'Orchestrating...'}
              </>
            ) : mode === 'refine' && schema ? (
              <>
                <Wand2 className="w-4 h-4" />
                Refine
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 fill-white" />
                Generate
              </>
            )}
          </button>
        </div>
      </div>

      {/* Example Prompts Dropdown */}
      {showExamples && (
        <div className="mt-2 bg-white dark:bg-[#141822] border border-slate-200 dark:border-slate-800 rounded-xl p-2 space-y-1 shadow-lg animate-fade-in">
          <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold px-2 py-1">
            Click to use an example prompt
          </p>
          {EXAMPLE_PROMPTS.map((example, i) => (
            <button
              key={i}
              type="button"
              onClick={() => handleExampleClick(example)}
              className="w-full text-left text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1b202e] rounded-lg px-3 py-2 transition-colors cursor-pointer"
            >
              {example}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default PromptInput;
