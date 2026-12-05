import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import { GraduationCap, Building2, KeyRound, MailCheck } from 'lucide-react';

export default function AuthPage() {
  const [view, setView] = useState('LOGIN');
  const [universities, setUniversities] = useState([]);
  const [form, setForm] = useState({
    universityId: '',
    name: '',
    email: '',
    password: '',
    branch: 'CSE',
    semester: 3,
    subject: '',
  });
  const [otp, setOtp] = useState('');
  const [resetForm, setResetForm] = useState({ email: '', otp: '', newPassword: '', step: 1 });
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, register, verifyOtp } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const fallbackList = [
      { id: 1, name: 'Galgotias University, Greater Noida', shortCode: 'GU' },
      { id: 2, name: 'Noida Institute of Engineering and Technology (NIET)', shortCode: 'NIET' },
      { id: 3, name: 'Sharda University, Greater Noida', shortCode: 'SHARDA' },
    ];

    api
      .get('/auth/universities')
      .then(({ data }) => {
        const list = data.universities?.length ? data.universities : fallbackList;
        setUniversities(list);
        setForm((prev) => ({ ...prev, universityId: list[0].id }));
      })
      .catch(() => {
        setUniversities(fallbackList);
        setForm((prev) => ({ ...prev, universityId: fallbackList[0].id }));
      });
  }, []);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (view === 'LOGIN') {
        await login(form.email, form.password, form.universityId || undefined);
        navigate('/notes');
      } else {
        const res = await register({
          ...form,
          universityId: Number(form.universityId),
          semester: Number(form.semester),
        });
        setInfo(res.message || 'Verification OTP sent! Check your email or backend terminal.');
        setView('OTP');
      }
    } catch (err) {
      const data = err.response?.data;
      setError(data?.error || 'Authentication failed.');
      if (data?.requiresVerification) {
        setInfo('Enter the 6-digit OTP sent to your email or printed in the backend terminal.');
        setView('OTP');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await verifyOtp(form.email, otp);
      navigate('/notes');
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setInfo('');
    try {
      const { data } = await api.post('/auth/resend-otp', { email: form.email });
      setInfo(data.message);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not resend OTP.');
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (resetForm.step === 1) {
        const { data } = await api.post('/auth/forgot-password', { email: resetForm.email });
        setInfo(data.message);
        setResetForm({ ...resetForm, step: 2 });
      } else {
        const { data } = await api.post('/auth/reset-password', {
          email: resetForm.email,
          otp: resetForm.otp,
          newPassword: resetForm.newPassword,
        });
        setInfo(data.message);
        setResetForm({ email: '', otp: '', newPassword: '', step: 1 });
        setView('LOGIN');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center justify-center gap-2.5 mb-2">
          <GraduationCap className="w-8 h-8 text-indigo-400" />
          <h1 className="text-2xl font-bold text-white">
            Campus<span className="text-indigo-400">Hub</span>
          </h1>
        </div>
        <p className="text-center text-xs text-slate-400 mb-6">
          University-Isolated Academic &amp; Campus Operations Portal
        </p>

        {(view === 'LOGIN' || view === 'REGISTER') && (
          <>
            <div className="grid grid-cols-2 bg-slate-800 p-1 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => { setView('LOGIN'); setError(''); setInfo(''); }}
                className={`py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                  view === 'LOGIN' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setView('REGISTER'); setError(''); setInfo(''); }}
                className={`py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                  view === 'REGISTER' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Register
              </button>
            </div>

            {info && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
                {info}
              </div>
            )}
            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-1">
                  <Building2 className="w-3.5 h-3.5 text-indigo-400" /> Select University / College
                </label>
                <select
                  required
                  value={form.universityId}
                  onChange={(e) => setForm({ ...form, universityId: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-indigo-500"
                >
                  {universities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.shortCode})
                    </option>
                  ))}
                </select>
              </div>

              {view === 'REGISTER' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Tanushka Srivastava"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">Branch / Dept</label>
                      <select
                        value={form.branch}
                        onChange={(e) => setForm({ ...form, branch: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-indigo-500"
                      >
                        <option value="CSE">CSE</option>
                        <option value="IT">IT</option>
                        <option value="AI-ML">AI &amp; ML</option>
                        <option value="ECE">ECE</option>
                        <option value="ME">ME</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">Semester (Year)</label>
                      <select
                        value={form.semester}
                        onChange={(e) => setForm({ ...form, semester: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-indigo-500"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                          <option key={s} value={s}>
                            Sem {s} (Year {Math.ceil(s / 2)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Core Subject Focus <span className="text-slate-500">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={form.subject}
                      onChange={(e) => setForm({ ...form, subject: e.target.value })}
                      placeholder="e.g., Data Structures, Operating Systems"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@galgotiasuniversity.edu.in"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-400">Password</label>
                  {view === 'LOGIN' && (
                    <button
                      type="button"
                      onClick={() => { setView('FORGOT'); setError(''); setInfo(''); }}
                      className="text-xs text-indigo-400 hover:text-indigo-300 cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Please wait...' : view === 'LOGIN' ? 'Sign In to Campus' : 'Create Campus Account'}
              </button>
            </form>
          </>
        )}

        {view === 'OTP' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="flex items-center justify-center gap-2 text-indigo-400 font-semibold">
              <MailCheck className="w-5 h-5" /> Verify Your Email
            </div>
            {info && (
              <div className="p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs">
                {info}
              </div>
            )}
            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                {error}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                6-Digit OTP sent to {form.email}
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-center tracking-widest font-mono text-lg focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify & Enter Campus'}
            </button>
            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={handleResendOtp}
                className="text-indigo-400 hover:text-indigo-300 cursor-pointer"
              >
                Resend OTP
              </button>
              <button
                type="button"
                onClick={() => { setView('LOGIN'); setError(''); }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                Back to Login
              </button>
            </div>
          </form>
        )}

        {view === 'FORGOT' && (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div className="flex items-center justify-center gap-2 text-indigo-400 font-semibold">
              <KeyRound className="w-5 h-5" /> Reset Password
            </div>
            {info && (
              <div className="p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs">
                {info}
              </div>
            )}
            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                {error}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Registered Email</label>
              <input
                type="email"
                required
                disabled={resetForm.step === 2}
                value={resetForm.email}
                onChange={(e) => setResetForm({ ...resetForm, email: e.target.value })}
                placeholder="you@gmail.com"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-indigo-500 disabled:opacity-60"
              />
            </div>

            {resetForm.step === 2 && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">6-Digit Reset Code</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={resetForm.otp}
                    onChange={(e) => setResetForm({ ...resetForm, otp: e.target.value })}
                    placeholder="123456"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-center font-mono tracking-widest focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={resetForm.newPassword}
                    onChange={(e) => setResetForm({ ...resetForm, newPassword: e.target.value })}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Please wait...' : resetForm.step === 1 ? 'Send Reset Code' : 'Update Password'}
            </button>
            <button
              type="button"
              onClick={() => { setView('LOGIN'); setError(''); setResetForm({ email: '', otp: '', newPassword: '', step: 1 }); }}
              className="w-full text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Back to Login
            </button>
          </form>
        )}
      </div>
    </div>
  );
}