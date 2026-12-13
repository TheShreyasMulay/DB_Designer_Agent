import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export const ThemeToggle = ({ className = '' }: { className?: string }) => {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to day theme' : 'Switch to night theme'}
      title={isDark ? 'Switch to Day Mode' : 'Switch to Night Mode'}
      className={`inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl border text-sm font-medium transition-all cursor-pointer ${
        isDark
          ? 'bg-slate-800/75 border-slate-700/80 text-amber-300 hover:bg-slate-700/80 hover:border-slate-600'
          : 'bg-slate-100/90 border-slate-200/90 text-slate-700 hover:bg-slate-200/80 hover:border-slate-300'
      } ${className}`}
    >
      {isDark ? (
        <>
          <Sun className="w-4 h-4" />
          <span className="hidden sm:inline">Day</span>
        </>
      ) : (
        <>
          <Moon className="w-4 h-4 text-indigo-600" />
          <span className="hidden sm:inline">Night</span>
        </>
      )}
    </button>
  );
};

export default ThemeToggle;
