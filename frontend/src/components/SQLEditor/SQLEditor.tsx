import { useEffect, useRef, useState } from 'react';
import Prism from 'prismjs';
import 'prismjs/components/prism-sql';
import { Copy, Check, Download } from 'lucide-react';
import { useCompiledSQL, useSchema } from '../../store/schemaStore';

export const SQLEditor = () => {
  const compiledSQL = useCompiledSQL();
  const schema = useSchema();
  const codeRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (codeRef.current && compiledSQL) {
      Prism.highlightElement(codeRef.current);
    }
  }, [compiledSQL]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(compiledSQL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([compiledSQL], { type: 'text/sql' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(schema?.name || 'schema').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.sql`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!schema) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-4">
        <p>Generated SQL will appear here</p>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-white dark:bg-[#0f1219] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
      {/* Header controls */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-[#141822]">
        <span className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {schema.dialect} DDL
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="btn-primary text-xs px-3 py-1.5 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            Download SQL
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="btn-secondary text-xs px-3 py-1.5 rounded-lg"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy
              </>
            )}
          </button>
        </div>
      </div>

      {/* Code Content */}
      <div className="flex-1 overflow-auto bg-[#0b0e14] text-slate-200">
        <div className="relative min-h-full">
          {/* Line Numbers */}
          <div className="absolute left-0 top-0 bottom-0 w-12 bg-[#11151f] border-r border-slate-800">
            <div className="p-4 font-mono text-xs sm:text-sm text-slate-500 text-right select-none">
              {compiledSQL.split('\n').map((_, i) => (
                <div key={i} className="leading-6">
                  {i + 1}
                </div>
              ))}
            </div>
          </div>

          {/* Code */}
          <pre className="font-mono text-xs sm:text-sm p-4 pl-16 text-slate-200 leading-6">
            <code ref={codeRef} className="language-sql">
              {compiledSQL}
            </code>
          </pre>
        </div>
      </div>
    </div>
  );
};

export default SQLEditor;
