import { useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck, Lock, Search } from 'lucide-react';

export default function GrievancesPage() {
  const { user } = useAuth();
  const [submitForm, setSubmitForm] = useState({ category: 'INFRASTRUCTURE', description: '', pin: '' });
  const [issuedTicket, setIssuedTicket] = useState(null);
  const [trackForm, setTrackForm] = useState({ trackingId: '', pin: '' });
  const [trackedResult, setTrackedResult] = useState(null);
  const [trackError, setTrackError] = useState('');
  const [adminList, setAdminList] = useState([]);

  const fetchAdminQueue = async () => {
    if (user?.role !== 'ADMIN') return;
    const { data } = await api.get('/grievances');
    setAdminList(data.grievances || []);
  };

  useEffect(() => {
    fetchAdminQueue();
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/grievances', submitForm);
      setIssuedTicket({ ...data.grievance, pin: submitForm.pin });
      setSubmitForm({ category: 'INFRASTRUCTURE', description: '', pin: '' });
      fetchAdminQueue();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to submit grievance.');
    }
  };

  const handleTrack = async (e) => {
    e.preventDefault();
    setTrackError('');
    setTrackedResult(null);
    try {
      const { data } = await api.post('/grievances/track', trackForm);
      setTrackedResult(data.grievance);
    } catch (err) {
      setTrackError(err.response?.data?.error || 'Tracking lookup failed.');
    }
  };

  const handleAdminRespond = async (id, status) => {
    const adminResponse = prompt('Enter official response for the student:');
    if (adminResponse === null) return;
    await api.patch(`/grievances/${id}/respond`, { status, adminResponse });
    fetchAdminQueue();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Anonymous Grievance Portal</h1>
        <p className="text-sm text-slate-500">Zero identity stored in database — track progress using only your secret GRV code & PIN</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-indigo-600" /> File Anonymous Grievance
          </h2>

          {issuedTicket && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 space-y-1">
              <p className="text-xs font-bold uppercase text-emerald-700">Save These Credentials Now</p>
              <p className="text-sm">Tracking ID: <span className="font-mono font-bold">{issuedTicket.trackingId}</span></p>
              <p className="text-sm">Secret PIN: <span className="font-mono font-bold">{issuedTicket.pin}</span></p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Category</label>
              <select
                value={submitForm.category}
                onChange={(e) => setSubmitForm({ ...submitForm, category: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="INFRASTRUCTURE">Infrastructure & Labs</option>
                <option value="ACADEMICS">Academics & Exams</option>
                <option value="HOSTEL">Hostel & Mess</option>
                <option value="HARASSMENT">Safety & Conduct</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Description</label>
              <textarea
                required
                rows={3}
                placeholder="Describe the issue clearly without including your name..."
                value={submitForm.description}
                onChange={(e) => setSubmitForm({ ...submitForm, description: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Create a 4–6 Digit Secret PIN</label>
              <input
                type="password"
                required
                minLength={4}
                maxLength={6}
                placeholder="e.g., 4321"
                value={submitForm.pin}
                onChange={(e) => setSubmitForm({ ...submitForm, pin: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono"
              />
            </div>

            <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer">
              Submit Anonymously
            </button>
          </form>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Lock className="w-5 h-5 text-slate-700" /> Track Status Anonymously
          </h2>

          <form onSubmit={handleTrack} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Tracking ID</label>
              <input
                type="text"
                required
                placeholder="GRV-2A7C559D"
                value={trackForm.trackingId}
                onChange={(e) => setTrackForm({ ...trackForm, trackingId: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Secret PIN</label>
              <input
                type="password"
                required
                placeholder="••••"
                value={trackForm.pin}
                onChange={(e) => setTrackForm({ ...trackForm, pin: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono"
              />
            </div>

            <button type="submit" className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
              <Search className="w-4 h-4" /> Check Status
            </button>
          </form>

          {trackError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {trackError}
            </div>
          )}

          {trackedResult && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-slate-900">{trackedResult.trackingId}</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
                  {trackedResult.status}
                </span>
              </div>
              <p className="text-slate-700">{trackedResult.description}</p>
              <div className="pt-2 border-t border-slate-200">
                <p className="text-xs font-semibold text-slate-500">Admin Response:</p>
                <p className="text-slate-800">{trackedResult.adminResponse || 'Awaiting review by administration.'}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {user?.role === 'ADMIN' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-slate-100 font-bold text-slate-900">
            Admin Grievance Moderation Queue (Identities Hidden)
          </div>
          <div className="divide-y divide-slate-100">
            {adminList.map((g) => (
              <div key={g.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-indigo-600">{g.trackingId}</span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100">{g.category}</span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">{g.status}</span>
                  </div>
                  <p className="text-sm text-slate-800 mt-1">{g.description}</p>
                  {g.adminResponse && (
                    <p className="text-xs text-emerald-700 mt-1">Response: {g.adminResponse}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleAdminRespond(g.id, 'IN_REVIEW')}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 cursor-pointer"
                  >
                    Mark In Review
                  </button>
                  <button
                    onClick={() => handleAdminRespond(g.id, 'RESOLVED')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 cursor-pointer"
                  >
                    Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}