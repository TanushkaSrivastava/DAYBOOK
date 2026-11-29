import { useEffect, useState } from 'react';
import api from '../api/axios';
import { ThumbsUp, Upload, ExternalLink } from 'lucide-react';

export default function NotesPage() {
  const [notes, setNotes] = useState([]);
  const [filters, setFilters] = useState({ branch: '', semester: '', type: '' });
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    title: '',
    subjectCode: '',
    branch: 'CSE',
    semester: '3',
    year: '2026',
    type: 'NOTE',
    file: null,
  });

  const fetchNotes = async () => {
    const params = {};
    if (filters.branch) params.branch = filters.branch;
    if (filters.semester) params.semester = filters.semester;
    if (filters.type) params.type = filters.type;
    const { data } = await api.get('/notes', { params });
    setNotes(data.notes || []);
  };

  useEffect(() => {
    fetchNotes();
  }, [filters]);

  const handleUpvote = async (id) => {
    try {
      await api.post(`/notes/${id}/upvote`);
      fetchNotes();
    } catch (err) {
      alert(err.response?.data?.error || 'Could not upvote.');
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!form.file) return alert('Please select a file.');
    setUploading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      await api.post('/notes', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setShowUpload(false);
      setForm({ title: '', subjectCode: '', branch: 'CSE', semester: '3', year: '2026', type: 'NOTE', file: null });
      fetchNotes();
      alert('Uploaded! Pending Admin/Faculty approval.');
    } catch (err) {
      alert(err.response?.data?.error || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notes & PYQ Repository</h1>
          <p className="text-sm text-slate-500">Verified lecture notes and previous year question papers</p>
        </div>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          {showUpload ? 'Close Form' : 'Upload Note / PYQ'}
        </button>
      </div>

      {showUpload && (
        <form onSubmit={handleUpload} className="bg-white border border-slate-200 rounded-2xl p-6 mb-6 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <input
            type="text"
            required
            placeholder="Title (e.g., Data Structures Unit 2)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            type="text"
            required
            placeholder="Subject Code (e.g., BCS301)"
            value={form.subjectCode}
            onChange={(e) => setForm({ ...form, subjectCode: e.target.value })}
            className="px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            className="px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="NOTE">Lecture Note</option>
            <option value="PYQ">PYQ Paper</option>
          </select>
          <select
            value={form.branch}
            onChange={(e) => setForm({ ...form, branch: e.target.value })}
            className="px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="CSE">CSE</option>
            <option value="IT">IT</option>
            <option value="ECE">ECE</option>
            <option value="ME">ME</option>
          </select>
          <select
            value={form.semester}
            onChange={(e) => setForm({ ...form, semester: e.target.value })}
            className="px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={s}>Semester {s}</option>
            ))}
          </select>
          <input
            type="file"
            required
            onChange={(e) => setForm({ ...form, file: e.target.files[0] })}
            className="text-sm text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold"
          />
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={uploading}
              className="px-5 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              {uploading ? 'Uploading to Cloudinary...' : 'Submit Resource'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-3 mb-6">
        <select
          value={filters.branch}
          onChange={(e) => setFilters({ ...filters, branch: e.target.value })}
          className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
        >
          <option value="">All Branches</option>
          <option value="CSE">CSE</option>
          <option value="IT">IT</option>
          <option value="ECE">ECE</option>
          <option value="ME">ME</option>
        </select>
        <select
          value={filters.semester}
          onChange={(e) => setFilters({ ...filters, semester: e.target.value })}
          className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
        >
          <option value="">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={s}>Sem {s}</option>
          ))}
        </select>
        <select
          value={filters.type}
          onChange={(e) => setFilters({ ...filters, type: e.target.value })}
          className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
        >
          <option value="">Notes & PYQs</option>
          <option value="NOTE">Notes Only</option>
          <option value="PYQ">PYQs Only</option>
        </select>
      </div>

      {notes.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 text-slate-500">
          No approved resources match your filters yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {notes.map((note) => (
            <div key={note.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    note.type === 'PYQ' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'
                  }`}>
                    {note.type}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    {note.subjectCode} • {note.branch} Sem {note.semester}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 text-lg mb-1">{note.title}</h3>
                <p className="text-xs text-slate-500 mb-4">Uploaded by {note.uploaderName || 'Student'}</p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  onClick={() => handleUpvote(note.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-semibold transition cursor-pointer"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  {note.upvotes}
                </button>
                <a
                  href={note.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                >
                  Open File <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}