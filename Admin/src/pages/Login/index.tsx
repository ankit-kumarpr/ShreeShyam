import { useState, type FormEvent, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, ShoppingBag, Mail, Lock, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Login() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { login, isAuthenticated, isLoading } = useAuth();

  const [email, setEmail]           = useState('');
  const [password, setPassword]     = useState('');
  const [showPassword, setShowPwd]  = useState(false);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');
  const [touched, setTouched]       = useState({ email: false, password: false });

  // If already logged in → go to dashboard
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      const from = (location.state as { from?: Location })?.from?.pathname ?? '/dashboard';
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate, location.state]);

  const emailError    = touched.email    && !email.trim() ? 'Email is required' : '';
  const passwordError = touched.password && !password     ? 'Password is required' : '';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched({ email: true, password: true });
    if (!email.trim() || !password) return;

    setLoading(true);
    setError('');

    const result = await login(email, password);
    setLoading(false);

    if (result.success) {
      const from = (location.state as { from?: Location })?.from?.pathname ?? '/dashboard';
      navigate(from, { replace: true });
    } else {
      setError(result.error ?? 'Invalid email or password.');
    }
  };

  // Show spinner while restoring session
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-mainbg">
        <div className="w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-mainbg flex">
      {/* Left decorative panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-primary-600 relative overflow-hidden flex-col items-center justify-center p-12">
        <div className="absolute top-[-80px] left-[-80px] w-72 h-72 rounded-full bg-white/5" />
        <div className="absolute bottom-[-100px] right-[-60px] w-96 h-96 rounded-full bg-white/5" />
        <div className="absolute top-1/2 left-[-40px] w-48 h-48 rounded-full bg-white/5 -translate-y-1/2" />

        <div className="relative z-10 max-w-md text-center">
          <div className="flex items-center justify-center gap-3 mb-10">
            <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-lg">
              <ShoppingBag size={24} className="text-primary-600" />
            </div>
            <span className="text-2xl font-bold text-white tracking-tight">Shree Shyam Traders</span>
          </div>

          {/* SVG dashboard preview */}
          <div className="bg-white/10 rounded-2xl p-6 mb-8 backdrop-blur-sm border border-white/20">
            <svg viewBox="0 0 320 200" className="w-full" fill="none">
              <rect x="8"  y="8" width="68" height="44" rx="8" fill="white" fillOpacity="0.15" />
              <rect x="84" y="8" width="68" height="44" rx="8" fill="white" fillOpacity="0.15" />
              <rect x="160" y="8" width="68" height="44" rx="8" fill="white" fillOpacity="0.15" />
              <rect x="236" y="8" width="76" height="44" rx="8" fill="white" fillOpacity="0.25" />
              <rect x="8"  y="62" width="196" height="128" rx="8" fill="white" fillOpacity="0.1" />
              <rect x="212" y="62" width="100" height="128" rx="8" fill="white" fillOpacity="0.1" />
              <rect x="24" y="140" width="14" height="38" rx="3" fill="white" fillOpacity="0.4" />
              <rect x="44" y="120" width="14" height="58" rx="3" fill="white" fillOpacity="0.7" />
              <rect x="64" y="130" width="14" height="48" rx="3" fill="white" fillOpacity="0.4" />
              <rect x="84" y="110" width="14" height="68" rx="3" fill="white" fillOpacity="0.7" />
              <rect x="104" y="125" width="14" height="53" rx="3" fill="white" fillOpacity="0.4" />
              <rect x="124" y="105" width="14" height="73" rx="3" fill="white" fillOpacity="0.7" />
              <rect x="144" y="115" width="14" height="63" rx="3" fill="white" fillOpacity="0.4" />
              <rect x="164" y="95"  width="14" height="83" rx="3" fill="white" fillOpacity="0.7" />
              <circle cx="262" cy="118" r="30" stroke="white" strokeOpacity="0.4" strokeWidth="12" fill="none" />
              <circle cx="262" cy="118" r="30" stroke="white" strokeOpacity="0.8" strokeWidth="12" fill="none"
                strokeDasharray="75 113" strokeDashoffset="28" strokeLinecap="round" />
              <rect x="24" y="78" width="60" height="6" rx="3" fill="white" fillOpacity="0.5" />
              <rect x="24" y="90" width="40" height="8" rx="3" fill="white" fillOpacity="0.8" />
            </svg>
          </div>

          <h2 className="text-2xl font-bold text-white mb-3">Manage Your Grocery Store</h2>
          <p className="text-primary-100 text-sm leading-relaxed">
            Complete visibility into orders, inventory, deliveries, and customers — all in one place.
          </p>
        </div>
      </div>

      {/* Right login form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="flex items-center justify-center gap-2.5 mb-8 lg:hidden">
            <div className="w-9 h-9 bg-primary-600 rounded-xl flex items-center justify-center">
              <ShoppingBag size={18} className="text-white" />
            </div>
            <span className="text-xl font-bold text-maintext">Shree Shyam Traders</span>
          </div>

          <div className="mb-7">
            <h1 className="text-2xl font-bold text-maintext">Welcome back</h1>
            <p className="text-sm text-subtext mt-1">Sign in to your admin panel</p>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg px-3.5 py-3 mb-5 text-xs">
              <AlertCircle size={15} className="flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-maintext mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail size={15} className={`absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${email ? 'text-primary-600' : 'text-subtext'}`} />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={e => { setEmail(e.target.value); setError(''); }}
                  onBlur={() => setTouched(t => ({ ...t, email: true }))}
                  placeholder="you@example.com"
                  className={`w-full pl-10 pr-4 py-2.5 text-sm bg-white border rounded-xl focus:outline-none focus:ring-2 transition-colors ${
                    emailError ? 'border-red-400 focus:ring-red-100' : 'border-border focus:ring-primary-100 focus:border-primary-500'
                  }`}
                />
              </div>
              {emailError && <p className="text-xs text-red-500 mt-1">{emailError}</p>}
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-xs font-medium text-maintext">Password</label>
                <button
                  type="button"
                  className="text-xs text-primary-600 hover:text-primary-700 font-medium"
                  onClick={() => setError('Password reset is not available. Contact a super admin.')}
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock size={15} className={`absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${password ? 'text-primary-600' : 'text-subtext'}`} />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError(''); }}
                  onBlur={() => setTouched(t => ({ ...t, password: true }))}
                  placeholder="••••••••"
                  className={`w-full pl-10 pr-11 py-2.5 text-sm bg-white border rounded-xl focus:outline-none focus:ring-2 transition-colors ${
                    passwordError ? 'border-red-400 focus:ring-red-100' : 'border-border focus:ring-primary-100 focus:border-primary-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(v => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-subtext hover:text-maintext transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {passwordError && <p className="text-xs text-red-500 mt-1">{passwordError}</p>}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-70 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Signing in...</>
              ) : 'Sign In'}
            </button>
          </form>

          <p className="text-center text-xs text-subtext mt-6">
            &copy; {new Date().getFullYear()} Shree Shyam Traders. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
