import { useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Calendar, Clock, CheckCircle, XCircle, Plus } from 'lucide-react';

export default function BookingsPage() {
  const { user } = useAuth();
  const [resources, setResources] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    resourceId: '',
    startTime: '',
    endTime: '',
    purpose: '',
  });
  const [newRes, setNewRes] = useState({ name: '', type: 'LAB', capacity: 60 });

  const loadData = async () => {
    const [resData, bookData] = await Promise.all([
      api.get('/bookings/resources'),
      api.get('/bookings'),
    ]);
    const list = resData.data.resources || [];
    setResources(list);
    if (list.length && !form.resourceId) {
      setForm((prev) => ({ ...prev, resourceId: list[0].id }));
    }
    setBookings(bookData.data.bookings || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleBook = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const { data } = await api.post('/bookings', {
        resourceId: Number(form.resourceId),
        startTime: new Date(form.startTime).toISOString(),
        endTime: new Date(form.endTime).toISOString(),
        purpose: form.purpose,
      });
      setSuccess(data.message);
      setForm({ ...form, startTime: '', endTime: '', purpose: '' });
      loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Booking failed.');
    }
  };

  const handleAddResource = async (e) => {
    e.preventDefault();
    try {
      await api.post('/bookings/resources', { ...newRes, capacity: Number(newRes.capacity) });
      setNewRes({ name: '', type: 'LAB', capacity: 60 });
      loadData();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to add resource.');
    }
  };

  const handleStatus = async (id, status) => {
    const rejectionReason = status === 'REJECTED' ? prompt('Reason for rejection:') : undefined;
    await api.patch(`/bookings/${id}/status`, { status, rejectionReason });
    loadData();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Lab & Room Bookings</h1>
        <p className="text-sm text-slate-500">Conflict-free slot scheduling backed by database range locks</p>
      </div>

      {user?.role === 'ADMIN' && (
        <form onSubmit={handleAddResource} className="bg-slate-900 text-white rounded-2xl p-5 flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">New Room / Lab Name</label>
            <input
              type="text"
              required
              placeholder="e.g., IoT & Robotics Lab"
              value={newRes.name}
              onChange={(e) => setNewRes({ ...newRes, name: e.target.value })}
              className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Type</label>
            <select
              value={newRes.type}
              onChange={(e) => setNewRes({ ...newRes, type: e.target.value })}
              className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
            >
              <option value="LAB">LAB</option>
              <option value="SEMINAR_HALL">SEMINAR_HALL</option>
              <option value="CLASSROOM">CLASSROOM</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Capacity</label>
            <input
              type="number"
              required
              value={newRes.capacity}
              onChange={(e) => setNewRes({ ...newRes, capacity: e.target.value })}
              className="w-24 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
            />
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold cursor-pointer">
            <Plus className="w-4 h-4" /> Add Resource
          </button>
        </form>
      )}

      {/* Booking Form */}
      <form onSubmit={handleBook} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <h2 className="font-bold text-slate-900">Reserve a Slot</h2>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
            {error}
          </div>
        )}
        {success && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-medium">
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Select Lab / Room</label>
            <select
              value={form.resourceId}
              onChange={(e) => setForm({ ...form, resourceId: e.target.value })}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
            >
              {resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.type} • Cap {r.capacity})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Start Time</label>
            <input
              type="datetime-local"
              required
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">End Time</label>
            <input
              type="datetime-local"
              required
              value={form.endTime}
              onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Purpose</label>
            <input
              type="text"
              required
              placeholder="e.g., SIH Prototype Testing"
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer">
            Book Time Slot
          </button>
        </div>
      </form>

      {/* Bookings List */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-100 font-bold text-slate-900">
          Scheduled & Pending Bookings
        </div>
        <div className="divide-y divide-slate-100">
          {bookings.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No bookings yet.</p>
          ) : (
            bookings.map((b) => (
              <div key={b.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{b.resourceName}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      b.status === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : b.status === 'REJECTED'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {b.status}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 mt-1">{b.purpose}</p>
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {new Date(b.startTime).toLocaleString()} → {new Date(b.endTime).toLocaleString()} • Booked by {b.userName}
                  </p>
                </div>

                {(user?.role === 'ADMIN' || user?.role === 'FACULTY') && b.status === 'PENDING' && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleStatus(b.id, 'APPROVED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 cursor-pointer"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => handleStatus(b.id, 'REJECTED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-500 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}