import { useEffect, useState } from 'react';
import api from '../api/axios';
import { Search, PlusCircle, Sparkles, CheckCircle2, MapPin } from 'lucide-react';

export default function LostFoundPage() {
  const [items, setItems] = useState([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [matches, setMatches] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    type: 'LOST',
    title: '',
    description: '',
    location: '',
    image: null,
  });

  const fetchItems = async () => {
    const params = { resolved: 'false' };
    if (typeFilter) params.type = typeFilter;
    if (search) params.search = search;
    const { data } = await api.get('/lost-found', { params });
    setItems(data.items || []);
  };

  useEffect(() => {
    fetchItems();
  }, [typeFilter, search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMatches([]);
    try {
      const fd = new FormData();
      fd.append('type', form.type);
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('location', form.location);
      if (form.image) fd.append('image', form.image);

      const { data } = await api.post('/lost-found', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMatches(data.potentialMatches || []);
      setForm({ type: 'LOST', title: '', description: '', location: '', image: null });
      fetchItems();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to post item.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolve = async (id) => {
    try {
      await api.patch(`/lost-found/${id}/resolve`);
      fetchItems();
    } catch (err) {
      alert(err.response?.data?.error || 'Only the original reporter or Admin can resolve this.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Lost & Found Matching</h1>
        <p className="text-sm text-slate-500">Report missing belongings or found items with automatic keyword & location matching</p>
      </div>

      {/* Report Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <h2 className="font-bold text-slate-900 flex items-center gap-2">
          <PlusCircle className="w-5 h-5 text-indigo-600" /> Post an Item
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            className="px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
          >
            <option value="LOST">I LOST an item</option>
            <option value="FOUND">I FOUND an item</option>
          </select>
          <input
            type="text"
            required
            placeholder="Item Name (e.g., Blue Casio Calculator)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            type="text"
            required
            placeholder="Location (e.g., Block C Library)"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setForm({ ...form, image: e.target.files[0] })}
            className="text-sm text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold"
          />
        </div>
        <textarea
          required
          rows={2}
          placeholder="Identifying details (color, stickers, time spotted...)"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Posting...' : 'Submit Post'}
          </button>
        </div>
      </form>

      {/* Auto-Match Alert Banner */}
      {matches.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-5">
          <div className="flex items-center gap-2 font-bold text-amber-900 mb-3">
            <Sparkles className="w-5 h-5 text-amber-600" />
            Potential Matches Found Automatically!
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {matches.map((m) => (
              <div key={m.id} className="bg-white p-3.5 rounded-xl border border-amber-200 text-sm">
                <span className="text-xs font-bold uppercase text-amber-700">{m.type}</span>
                <p className="font-bold text-slate-900">{m.title}</p>
                <p className="text-slate-600 text-xs">{m.description} • {m.location}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by item or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
        >
          <option value="">All Open Posts</option>
          <option value="LOST">Lost Only</option>
          <option value="FOUND">Found Only</option>
        </select>
      </div>

      {/* Items Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((item) => (
          <div key={item.id} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm flex flex-col justify-between">
            <div>
              <img src={item.imageUrl} alt={item.title} className="w-full h-44 object-cover bg-slate-100" />
              <div className="p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    item.type === 'LOST' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {item.type}
                  </span>
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {item.location}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 text-lg">{item.title}</h3>
                <p className="text-sm text-slate-600 mt-1">{item.description}</p>
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-500">By {item.reporterName}</span>
              <button
                onClick={() => handleResolve(item.id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}