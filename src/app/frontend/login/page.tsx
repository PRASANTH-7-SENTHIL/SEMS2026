'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { Lock, Mail, ShieldAlert, ArrowLeft, Eye, EyeOff, KeyRound, Sparkles, ArrowRight } from 'lucide-react';

function LoginContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const [role, setRole] = useState<'HR' | 'LEAD' | 'EMPLOYEE'>('EMPLOYEE');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync role with URL parameters if provided
  useEffect(() => {
    const urlRole = searchParams.get('role')?.toUpperCase();
    if (urlRole === 'HR' || urlRole === 'LEAD' || urlRole === 'EMPLOYEE') {
      setRole(urlRole as 'HR' | 'LEAD' | 'EMPLOYEE');
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: email, email, password, role }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Invalid credentials');
      }

      // Verify the role matches their login panel role (security boundary check)
      const allowedRoles = role === 'LEAD' ? ['LEAD', 'TEAM_LEAD'] : [role];
      if (!allowedRoles.includes(data.user.role)) {
        throw new Error(`Role mismatch. This account is registered as ${data.user.role}.`);
      }

      // Store basic user info in localStorage
      localStorage.setItem('sems_user', JSON.stringify(data.user));

      // Redirect to correct dashboard
      if (role === 'HR') {
        const userEmail = String(data.user?.email || email || '').toLowerCase();
        if (userEmail.includes('hr1')) {
          router.push('/hr1_dashboard');
        } else if (userEmail.includes('hr2')) {
          router.push('/hr2_dashboard');
        } else if (userEmail.includes('hr3')) {
          router.push('/hr3_dashboard');
        } else if (userEmail.includes('hr4')) {
          router.push('/hr4_dashboard');
        } else if (userEmail.includes('hr5')) {
          router.push('/hr5_dashboard');
        } else {
          router.push('/hr_dashboard');
        }
      } else if (role === 'LEAD') {
        router.push('/team_lead_dashboard');
      } else {
        router.push('/employee_dashboard');
      }
    } catch (err: any) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0b] text-[#f3f4f6] flex flex-col justify-between py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden font-sans">
      
      {/* Background Radial Illumination Glows */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-red-600/10 rounded-full filter blur-[150px] pointer-events-none"></div>
      <div className="absolute bottom-10 right-10 w-[400px] h-[400px] bg-purple-600/10 rounded-full filter blur-[120px] pointer-events-none"></div>

      {/* Top Capsule Header */}
      <header className="z-20 relative max-w-7xl mx-auto w-full flex items-center justify-between">
        <Link href="/frontend" className="flex items-center gap-3 group">
          <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center font-bold text-white tracking-tighter text-xl shadow-lg shadow-red-600/30 group-hover:scale-105 transition-transform">
            I
          </div>
          <span className="font-extrabold text-xl tracking-wider text-white">INNOVTRIX</span>
        </Link>

        <Link 
          href="/frontend" 
          className="inline-flex items-center gap-2 text-xs font-semibold text-white/80 hover:text-white bg-white/5 border border-white/10 rounded-full px-4 py-2 backdrop-blur hover:bg-white/10 transition-all group"
        >
          <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
          Return to Home
        </Link>
      </header>

      {/* Main Glassmorphic Login Card */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 my-auto py-8">
        
        {/* Card Header Badge & Title */}
        <div className="text-center space-y-3 mb-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15 backdrop-blur text-xs font-semibold text-white/90">
            <Sparkles size={13} className="text-red-400" />
            <span>SECURE WORKSPACE AUTHENTICATION</span>
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Sign In to SEMS
          </h2>
          <p className="text-xs text-gray-400">
            Access live operational telemetry, project dashboards & role features.
          </p>
        </div>

        {/* Glassmorphic Form Card */}
        <div className="glass px-6 py-8 rounded-3xl border border-white/15 backdrop-blur-2xl shadow-2xl sm:px-10 space-y-6">
          
          {/* Role Selector Capsule Tabs */}
          <div className="grid grid-cols-3 gap-1.5 bg-white/5 border border-white/10 p-1.5 rounded-full backdrop-blur">
            <button
              type="button"
              onClick={() => { setRole('EMPLOYEE'); setError(null); router.push('/frontend/login?role=EMPLOYEE'); }}
              className={`py-2 text-xs font-bold rounded-full transition-all ${
                role === 'EMPLOYEE' 
                  ? 'bg-red-600 text-white shadow-lg shadow-red-600/30 scale-[1.02]' 
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              Employee
            </button>
            <button
              type="button"
              onClick={() => { setRole('LEAD'); setError(null); router.push('/frontend/login?role=LEAD'); }}
              className={`py-2 text-xs font-bold rounded-full transition-all ${
                role === 'LEAD' 
                  ? 'bg-red-600 text-white shadow-lg shadow-red-600/30 scale-[1.02]' 
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              Team Lead
            </button>
            <button
              type="button"
              onClick={() => { setRole('HR'); setError(null); router.push('/frontend/login?role=HR'); }}
              className={`py-2 text-xs font-bold rounded-full transition-all ${
                role === 'HR' 
                  ? 'bg-red-600 text-white shadow-lg shadow-red-600/30 scale-[1.02]' 
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              HR Admin
            </button>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-start gap-3 text-red-400 text-xs leading-normal animate-fade-slide-in-1">
              <ShieldAlert size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
                Login ID / Email / Registration ID
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                  <Mail size={16} />
                </div>
                <input
                  required
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-xl pl-10 pr-3 py-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-red-500 transition-all font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                  <Lock size={16} />
                </div>
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-xl pl-10 pr-10 py-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-red-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-red-600/30 flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>AUTHENTICATING...</span>
                </div>
              ) : (
                <>
                  <span>Sign In to Dashboard</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Credentials Reminder */}
          <div className="p-3 bg-white/5 border border-white/5 rounded-2xl space-y-1 text-[11px] text-gray-400">
            <div className="font-bold text-gray-300 flex items-center gap-1.5">
              <KeyRound size={12} className="text-red-400" /> Demo Credentials:
            </div>
            {role === 'HR' && <div>• Email: <span className="text-white font-mono">hr1@gmail.com</span> | Password: <span className="text-white font-mono">@hr10000</span></div>}
            {role === 'LEAD' && <div>• Use Team Lead ID (e.g. <span className="text-purple-400 font-mono">TL0001</span>) created by HR</div>}
            {role === 'EMPLOYEE' && <div>• Use Employee ID (e.g. <span className="text-purple-400 font-mono">EMP0001</span>) created by Team Lead</div>}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-gray-600 relative z-20">
        &copy; {new Date().getFullYear()} Innovtrix Technologies. SEMS Security Portal.
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0a0a0b] flex items-center justify-center text-white font-mono text-sm tracking-widest animate-pulse">
        LOADING AUTHENTICATION MODULE...
      </div>
    }>
      <LoginContent />
    </Suspense>
  );
}
