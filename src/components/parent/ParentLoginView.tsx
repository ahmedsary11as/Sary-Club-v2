import React, { useState } from 'react';
import { useParentAuth } from '../../context/ParentAuthContext';
import { Shield, Lock, Phone, Mail, ArrowRight, AlertCircle, Eye, EyeOff, Globe, Sparkles } from 'lucide-react';

interface Props {
  onSwitchToStaffLogin?: () => void;
}

export const ParentLoginView: React.FC<Props> = ({ onSwitchToStaffLogin }) => {
  const { login } = useParentAuth();
  const [lang, setLang] = useState<'en' | 'ar'>('en');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAr = lang === 'ar';

  const t = {
    badge: isAr ? 'بوابة أولياء الأمور الرسمية' : 'Official Parent Portal',
    title: isAr ? 'نادي ساري لكرة القدم' : "Sary's Football Club",
    subtitle: isAr
      ? 'سجل دخولك لمتابعة تدريبات طفلك، رصيد الحصص، الحضور، وتقارير التقييم الفني المعتمدة.'
      : "Log in to track your child's training schedule, session balance, attendance, and official evaluation reports.",
    identifierLabel: isAr ? 'البريد الإلكتروني أو رقم الهاتف' : 'Email or Phone Number',
    identifierPlaceholder: isAr ? 'أدخل البريد أو رقم الهاتف المسجل' : 'e.g. parent@example.com or +20 100 ...',
    passwordLabel: isAr ? 'كلمة المرور' : 'Password',
    passwordPlaceholder: isAr ? 'أدخل كلمة المرور الخاصة بك' : 'Enter your portal password',
    signInBtn: isAr ? 'تسجيل الدخول إلى البوابة' : 'Sign In to Parent Portal',
    signingIn: isAr ? 'جاري التحقق...' : 'Signing in...',
    needHelp: isAr
      ? 'هل تحتاج إلى مساعدة؟ لم يتم تفعيل حسابك بعد؟ تواصل مع إدارة الأكاديمية.'
      : 'Need help or haven’t received your login credentials yet? Contact the academy front desk.',
    switchToStaff: isAr ? 'الدخول كمدرب أو مدير' : 'Staff / Coach Sign In',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password.trim()) {
      setError(isAr ? 'يرجى إدخال البريد/الهاتف وكلمة المرور' : 'Please enter your email or phone and password.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await login(identifier.trim(), password.trim());
    } catch (err: any) {
      console.error('Parent login error:', err);
      setError(err?.message || (isAr ? 'فشل تسجيل الدخول. يرجى التحقق من البيانات.' : 'Login failed. Please check your credentials.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen bg-zinc-950 flex flex-col justify-between p-4 sm:p-6 selection:bg-emerald-500 selection:text-white"
    >
      {/* Top Bar with Language Selector & Switch to Staff */}
      <header className="w-full max-w-md mx-auto flex items-center justify-between pt-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 font-black text-sm">
            S
          </div>
          <span className="text-xs font-bold text-zinc-300 tracking-wide uppercase">
            {isAr ? "نادي ساري" : "Sary's Club"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isAr ? 'English' : 'العربية'}</span>
          </button>
        </div>
      </header>

      {/* Main Login Card */}
      <main className="w-full max-w-md mx-auto my-auto py-8">
        <div className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          {/* Header Title */}
          <div className="text-center space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.badge}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {t.title}
            </h1>
            <p className="text-xs text-zinc-400 leading-relaxed px-2">
              {t.subtitle}
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-start gap-3 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <p className="leading-snug">{error}</p>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-300">
                {t.identifierLabel}
              </label>
              <div className="relative">
                <div className={`absolute inset-y-0 ${isAr ? 'right-0 pr-3.5' : 'left-0 pl-3.5'} flex items-center pointer-events-none text-zinc-500`}>
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t.identifierPlaceholder}
                  className={`w-full ${isAr ? 'pr-10 pl-3.5 text-right' : 'pl-10 pr-3.5 text-left'} py-3 bg-zinc-950 border border-zinc-800 rounded-2xl text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition`}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-300">
                {t.passwordLabel}
              </label>
              <div className="relative">
                <div className={`absolute inset-y-0 ${isAr ? 'right-0 pr-3.5' : 'left-0 pl-3.5'} flex items-center pointer-events-none text-zinc-500`}>
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.passwordPlaceholder}
                  className={`w-full ${isAr ? 'pr-10 pl-10 text-right' : 'pl-10 pr-10 text-left'} py-3 bg-zinc-950 border border-zinc-800 rounded-2xl text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute inset-y-0 ${isAr ? 'left-0 pl-3.5' : 'right-0 pr-3.5'} flex items-center text-zinc-500 hover:text-zinc-300 transition cursor-pointer`}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] disabled:opacity-50 text-white rounded-2xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-950/50 mt-2"
            >
              {loading ? (
                <span>{t.signingIn}</span>
              ) : (
                <>
                  <span>{t.signInBtn}</span>
                  <ArrowRight className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
                </>
              )}
            </button>
          </form>

          {/* Help notice */}
          <div className="pt-2 border-t border-zinc-800/80 text-center">
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              {t.needHelp}
            </p>
          </div>
        </div>

        {/* Switch to Staff Login */}
        {onSwitchToStaffLogin && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={onSwitchToStaffLogin}
              className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-emerald-400 transition cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{t.switchToStaff}</span>
            </button>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="w-full max-w-md mx-auto text-center pb-2">
        <p className="text-[10px] text-zinc-600 font-medium">
          © {new Date().getFullYear()} Sary's Club Academy. All rights reserved.
        </p>
      </footer>
    </div>
  );
};
