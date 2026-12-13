import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Database, ArrowRight } from 'lucide-react';
import { ThemeToggle } from '../components/common/ThemeToggle';

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email');
      return;
    }

    try {
      login(email, password);
      navigate('/app');
    } catch {
      setError('Login failed. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-[#edf5ff] dark:bg-[#07090f] text-slate-800 dark:text-slate-200 flex flex-col transition-colors duration-200">
      {/* Header */}
      <nav className="border-b border-sky-200/80 dark:border-slate-800 bg-[#f4f9ff]/85 dark:bg-[#07090f]/80 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 hover:opacity-80 transition cursor-pointer"
          >
            <div className="p-1.5 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white">
              <Database className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold text-slate-900 dark:text-white">DBArchitect AI</span>
          </button>
          <ThemeToggle />
        </div>
      </nav>

      {/* Login Form */}
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white/95 dark:bg-[#0f1219] border border-sky-200/80 dark:border-slate-800 rounded-2xl p-8 shadow-xl shadow-sky-900/5 dark:shadow-black/40">
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Welcome back</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Sign in to access your Database Architecture Studio & history
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-sm">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-[#161a23] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-[#161a23] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 transition"
              />
            </div>

            <button
              type="submit"
              className="btn-primary w-full py-3"
            >
              Sign In <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 text-center mb-3">Quick Demo Access</p>
            <button
              type="button"
              onClick={() => {
                setEmail('demo@example.com');
                setPassword('demo123');
              }}
              className="btn-secondary w-full py-2.5 text-sm"
            >
              Fill Demo Credentials
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
