import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  GraduationCap,
  Mail,
  Lock,
  User as UserIcon,
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff
} from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';

const AUTH_BG_URL = 'https://i.ibb.co/KY0bJNW/b151bd61-2587-445b-b245-2ddaea928120.png';

function formatEmailAuto(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '';
  if (!clean.includes('@')) {
    return `${clean}@gmail.com`;
  }
  if (clean.toLowerCase().endsWith('@gmail')) {
    return `${clean}.com`;
  }
  return clean;
}

export function SignUpPage() {
  const { signUp, signIn } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [systemName, setSystemName] = useState('ប្រព័ន្ធគ្រប់គ្រងមណ្ឌលនិស្សិត');
  const [adminLogoUrl, setAdminLogoUrl] = useState(
    'https://i.ibb.co/tphX7kd4/ce2e43f3-9d48-4d71-86a6-dd1ac3d77c49.png'
  );

  useEffect(() => {
    supabase
      .from('bipa_settings')
      .select('*')
      .eq('id', '1')
      .maybeSingle()
      .then(({ data }) => {
        if (data?.logo_url) setAdminLogoUrl(data.logo_url);
        if (data?.name_km) setSystemName(data.name_km);
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('ពាក្យសម្ងាត់បញ្ជាក់មិនផ្ទៀងផ្ទាត់គ្នាទេ។');
      return;
    }

    if (password.length < 6) {
      setError('ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៦ តួអក្សរ។');
      return;
    }

    const finalEmail = formatEmailAuto(email);
    setLoading(true);
    const { error: signUpError } = await signUp(finalEmail, password, fullName.trim());

    if (signUpError) {
      setLoading(false);
      setError(signUpError);
      return;
    }

    localStorage.setItem(`bipa_local_pwd_${finalEmail.toLowerCase()}`, password);
    await signIn(finalEmail, password);
    setLoading(false);
    navigate('/dashboard');
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 overflow-hidden select-none bipa-auth-font">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;500;600;700&family=Moul&display=swap');
        .bipa-auth-font {
          font-family: 'Kantumruy Pro', 'Khmer OS Battambang', sans-serif !important;
        }
        .bipa-auth-title {
          font-family: 'Moul', 'Kantumruy Pro', serif !important;
          font-weight: 400 !important;
        }
        @keyframes breathingFloat {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-5px) scale(1.06); }
        }
        .animate-float-logo {
          animation: breathingFloat 3.5s ease-in-out infinite;
        }
      `}</style>

      <img
        src={AUTH_BG_URL}
        alt="Background"
        className="absolute inset-0 w-full h-full object-cover object-center scale-105 pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#06122e]/60 via-[#091e4a]/65 to-[#040d21]/85 backdrop-blur-[2px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-[420px] my-auto">
        <div className="flex flex-col items-center mb-4 space-y-2 text-center">
          <div
            onClick={() => navigate('/')}
            className="animate-float-logo flex items-center justify-center w-18 h-18 rounded-full bg-white/95 p-1.5 shadow-[0_0_30px_rgba(59,130,246,0.6)] border-2 border-white/80 cursor-pointer"
            style={{ width: '74px', height: '74px' }}
          >
            {adminLogoUrl ? (
              <img
                src={adminLogoUrl}
                alt="System Logo"
                className="w-full h-full object-contain rounded-full"
              />
            ) : (
              <GraduationCap className="h-9 w-9 text-blue-700" />
            )}
          </div>
          <div className="space-y-1">
            <h1 className="bipa-auth-title text-lg sm:text-xl text-white tracking-wide drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]">
              {systemName}
            </h1>
            <p className="text-xs font-medium text-blue-100/90 drop-shadow">
              បង្កើតគណនីរបស់អ្នកដើម្បីប្រើប្រាស់មុខងារ
            </p>
          </div>
        </div>

        <Card className="bg-slate-950/45 backdrop-blur-xl border border-white/20 shadow-[0_20px_60px_rgba(0,0,0,0.6)] rounded-3xl overflow-hidden text-white">
          <CardContent className="p-5 sm:p-6">
            {error && (
              <Alert
                variant="destructive"
                className="mb-4 bg-rose-950/70 backdrop-blur-md border-rose-500/50 text-rose-200 py-2.5 rounded-2xl"
              >
                <AlertCircle className="h-4 w-4 text-rose-400" />
                <AlertDescription className="text-xs font-semibold leading-relaxed">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1">
                <Label htmlFor="fullName" className="text-blue-100 text-xs font-semibold">
                  ឈ្មោះពេញ
                </Label>
                <div className="relative">
                  <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-300/80" />
                  <Input
                    id="fullName"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="នាមត្រកូល និងនាមខ្លួន"
                    style={{ fontSize: '13px' }}
                    className="pl-10 h-10 rounded-xl bg-slate-900/60 border-white/20 text-white placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-sky-400 font-medium"
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="email" className="text-blue-100 text-xs font-semibold">
                  អ៊ីមែល (ដាក់តែឈ្មោះ ឬ @gmail ក៏បាន)
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-300/80" />
                  <Input
                    id="email"
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ឧ. username@gmail.com"
                    style={{ fontSize: '13px' }}
                    className="pl-10 h-10 rounded-xl bg-slate-900/60 border-white/20 text-white placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-sky-400 font-medium"
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="password" className="text-blue-100 text-xs font-semibold">
                  ពាក្យសម្ងាត់
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-300/80" />
                  <Input
                    id="password"
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    style={{ fontSize: '13px' }}
                    className="pl-10 pr-10 h-10 rounded-xl bg-slate-900/60 border-white/20 text-white placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-sky-400 font-medium"
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 hover:text-white p-1"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="confirmPassword" className="text-blue-100 text-xs font-semibold">
                  បញ្ជាក់ពាក្យសម្ងាត់
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-300/80" />
                  <Input
                    id="confirmPassword"
                    type={showPass ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    style={{ fontSize: '13px' }}
                    className="pl-10 h-10 rounded-xl bg-slate-900/60 border-white/20 text-white placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-sky-400 font-medium"
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <Button
                  type="submit"
                  className="flex-1 bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white h-11 text-xs sm:text-sm font-bold rounded-xl shadow-lg shadow-blue-500/35 border-0 transition-all active:scale-95"
                  disabled={loading}
                >
                  {loading ? 'កំពុងបង្កើត...' : 'បង្កើតគណនី'}
                </Button>

                <span className="text-xs text-blue-200/80 font-semibold">ឬ</span>

                <GoogleSignInButton redirectTo="/dashboard" disabled={loading} onError={setError} />
              </div>
            </form>
          </CardContent>

          <div className="bg-slate-950/50 px-5 py-3 border-t border-white/15 text-center">
            <p className="text-xs text-blue-100/90 font-medium">
              មានគណនីរួចហើយ?{' '}
              <Link
                to="/signin"
                className="text-amber-400 hover:text-amber-300 font-bold hover:underline ml-1"
              >
                ចូលគណនី
              </Link>
            </p>
          </div>
        </Card>

        <div className="mt-4 flex justify-center">
          <Link
            to="/"
            className="inline-flex items-center px-4 py-2 rounded-full bg-slate-950/40 hover:bg-slate-950/65 border border-white/15 backdrop-blur-md text-xs font-bold text-blue-100 hover:text-white transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
            ត្រឡប់ទៅទំព័រដើម
          </Link>
        </div>
      </div>
    </div>
  );
}