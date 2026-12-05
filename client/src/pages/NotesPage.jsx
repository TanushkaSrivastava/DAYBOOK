import { useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import {
  ThumbsUp,
  Upload,
  ExternalLink,
  Folder,
  FolderOpen,
  LayoutGrid,
  ChevronRight,
  Search,
  FileText,
} from 'lucide-react';

const formatBytes = (bytes) => {
  if (!bytes) return null;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function NotesPage() {
  const [notes, setNotes] = useState([]);
  const [viewMode, setViewMode] = useState('FOLDERS'); // 'FOLDERS' | 'ALL'
  const [folderPath, setFolderPath] = useState({ branch: null, semester: null, subjectCode: null });
  const [filters, setFilters] = useState({ branch: '', semester: '', type: '', search: '' });
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    title: '',
    subjectCode: '',
    subjectName: '',
    branch: 'CSE',
    semester: '3',
    year: '2026',
    type: 'NOTE',
    file: null,
  });

  const fetchNotes = async () => {
    const params = {};
    if (viewMode === 'ALL') {
      if (filters.branch) params.branch = filters.branch;
      if (filters.semester) params.semester = filters.semester;
      if (filters.type) params.type = filters.type;
      if (filters.search) params.search = filters.search;
    }
    const { data } = await api.get('/notes', { params });
    setNotes(data.notes || []);
  };

  useEffect(() => {
    fetchNotes();
  }, [filters, viewMode]);

  // Build Branch -> Semester -> Subject folder tree from approved notes
  const folderTree = useMemo(() => {
    const branches = {};
    notes.forEach((n) => {
      if (!branches[n.branch]) branches[n.branch] = { count: 0, semesters: {} };
      branches[n.branch].count += 1;

      if (!branches[n.branch].semesters[n.semester]) {
        branches[n.branch].semesters[n.semester] = { count: 0, subjects: {} };
      }
      branches[n.branch].semesters[n.semester].count += 1;

      const subKey = n.subjectCode;
      if (!branches[n.branch].semesters[n.semester].subjects[subKey]) {
        branches[n.branch].semesters[n.semester].subjects[subKey] = {
          subjectCode: n.subjectCode,
          subjectName: n.subjectName || n.subjectCode,
          items: [],
        };
      }
      branches[n.branch].semesters[n.semester].subjects[subKey].items.push(n);
    });
    return branches;
  }, [notes]);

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
      Object.entries(form).forEach(([k, v]) => {
        if (v !== null) fd.append(k, v);
      });
      const { data } = await api.post('/notes', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setShowUpload(false);
      setForm({
        title: '',
        subjectCode: '',
        subjectName: '',
        branch: 'CSE',
        semester: '3',
        year: '2026',
        type: 'NOTE',
        file: null,
      });
      fetchNotes();
      alert(data.message || 'Uploaded successfully!');
    } catch (err) {
      alert(err.response?.data?.error || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const activeSubjectItems =
    folderPath.branch && folderPath.semester && folderPath.subjectCode
      ? folderTree[folderPath.branch]?.semesters[folderPath.semester]?.subjects[folderPath.subjectCode]?.items || []
      : [];

  const displayedNotes = viewMode === 'FOLDERS' ? activeSubjectItems : notes;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notes & PYQ Repository</h1>
          <p className="text-sm text-slate-500">
            Organized by Branch, Semester & Subject with deduplicated storage
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex bg-slate-200/80 p-1 rounded-xl">
            <button
              onClick={() => setViewMode('FOLDERS')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'FOLDERS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5 text-indigo-600" /> Folders
            </button>
            <button
              onClick={() => setViewMode('ALL')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" /> All Files
            </button>
          </div>

          <button
            onClick={() => setShowUpload(!showUpload)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            {showUpload ? 'Close Form' : 'Upload Note / PYQ'}
          </button>
        </div>
      </div>

      {/* Upload Form */}
      {showUpload && (
        <form
          onSubmit={handleUpload}
          className="bg-white border border-slate-200 rounded-2xl p-6 mb-6 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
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
          <input
            type="text"
            required
            placeholder="Subject Name (e.g., Data Structures)"
            value={form.subjectName}
            onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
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
            <option value="AI-ML">AI & ML</option>
            <option value="ECE">ECE</option>
            <option value="ME">ME</option>
          </select>
          <select
            value={form.semester}
            onChange={(e) => setForm({ ...form, semester: e.target.value })}
            className="px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={s}>
                Semester {s}
              </option>
            ))}
          </select>
          <input
            type="file"
            required
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            onChange={(e) => setForm({ ...form, file: e.target.files[0] })}
            className="sm:col-span-2 text-sm text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold"
          />
          <div className="flex justify-end items-center">
            <button
              type="submit"
              disabled={uploading}
              className="w-full sm:w-auto px-5 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              {uploading ? 'Optimizing & Uploading...' : 'Submit Resource'}
            </button>
          </div>
        </form>
      )}

      {/* FOLDER VIEW */}
      {viewMode === 'FOLDERS' && (
        <div className="mb-6">
          {/* Breadcrumb Bar */}
          <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-4 py-2.5 mb-5 text-sm">
            <button
              onClick={() => setFolderPath({ branch: null, semester: null, subjectCode: null })}
              className={`font-semibold cursor-pointer ${
                !folderPath.branch ? 'text-indigo-600' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Branches
            </button>
            {folderPath.branch && (
              <>
                <ChevronRight className="w-4 h-4 text-slate-400" />
                <button
                  onClick={() => setFolderPath({ branch: folderPath.branch, semester: null, subjectCode: null })}
                  className={`font-semibold cursor-pointer ${
                    !folderPath.semester ? 'text-indigo-600' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {folderPath.branch}
                </button>
              </>
            )}
            {folderPath.semester && (
              <>
                <ChevronRight className="w-4 h-4 text-slate-400" />
                <button
                  onClick={() =>
                    setFolderPath({ branch: folderPath.branch, semester: folderPath.semester, subjectCode: null })
                  }
                  className={`font-semibold cursor-pointer ${
                    !folderPath.subjectCode ? 'text-indigo-600' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semester {folderPath.semester}
                </button>
              </>
            )}
            {folderPath.subjectCode && (
              <>
                <ChevronRight className="w-4 h-4 text-slate-400" />
                <span className="font-semibold text-indigo-600">{folderPath.subjectCode}</span>
              </>
            )}
          </div>

          {/* Level 1: Branch Folders */}
          {!folderPath.branch && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {Object.entries(folderTree).map(([branchName, info]) => (
                <button
                  key={branchName}
                  onClick={() => setFolderPath({ branch: branchName, semester: null, subjectCode: null })}
                  className="bg-white border border-slate-200 hover:border-indigo-400 rounded-2xl p-5 text-left shadow-xs transition flex items-center gap-3.5 cursor-pointer group"
                >
                  <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition">
                    <Folder className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">{branchName}</h3>
                    <p className="text-xs text-slate-500">
                      {info.count} {info.count === 1 ? 'resource' : 'resources'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Level 2: Semester Folders */}
          {folderPath.branch && !folderPath.semester && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {Object.entries(folderTree[folderPath.branch]?.semesters || {})
                .sort(([a], [b]) => Number(a) - Number(b))
                .map(([sem, info]) => (
                  <button
                    key={sem}
                    onClick={() =>
                      setFolderPath({ branch: folderPath.branch, semester: Number(sem), subjectCode: null })
                    }
                    className="bg-white border border-slate-200 hover:border-indigo-400 rounded-2xl p-5 text-left shadow-xs transition flex items-center gap-3.5 cursor-pointer group"
                  >
                    <div className="p-3 rounded-xl bg-amber-50 text-amber-600 group-hover:bg-amber-500 group-hover:text-white transition">
                      <Folder className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">Semester {sem}</h3>
                      <p className="text-xs text-slate-500">
                        {Object.keys(info.subjects).length} subjects • {info.count} files
                      </p>
                    </div>
                  </button>
                ))}
            </div>
          )}

          {/* Level 3: Subject Folders */}
          {folderPath.branch && folderPath.semester && !folderPath.subjectCode && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {Object.values(
                folderTree[folderPath.branch]?.semesters[folderPath.semester]?.subjects || {}
              ).map((sub) => (
                <button
                  key={sub.subjectCode}
                  onClick={() =>
                    setFolderPath({
                      branch: folderPath.branch,
                      semester: folderPath.semester,
                      subjectCode: sub.subjectCode,
                    })
                  }
                  className="bg-white border border-slate-200 hover:border-indigo-400 rounded-2xl p-5 text-left shadow-xs transition flex items-center gap-3.5 cursor-pointer group"
                >
                  <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-mono font-semibold text-indigo-600">{sub.subjectCode}</span>
                    <h3 className="font-bold text-slate-900 truncate">{sub.subjectName}</h3>
                    <p className="text-xs text-slate-500">{sub.items.length} files</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ALL FILES FILTER BAR */}
      {viewMode === 'ALL' && (
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              placeholder="Search notes or PYQs..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="w-full pl-9 pr-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <select
            value={filters.branch}
            onChange={(e) => setFilters({ ...filters, branch: e.target.value })}
            className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
          >
            <option value="">All Branches</option>
            <option value="CSE">CSE</option>
            <option value="IT">IT</option>
            <option value="AI-ML">AI & ML</option>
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
              <option key={s} value={s}>
                Sem {s}
              </option>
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
      )}

      {/* FILES GRID (Shown inside a Subject folder or in All Files mode) */}
      {(viewMode === 'ALL' || folderPath.subjectCode) && (
        <>
          {displayedNotes.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 text-slate-500">
              No approved resources match your selection yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayedNotes.map((note) => (
                <div
                  key={note.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          note.type === 'PYQ' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        {note.type}
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        {note.subjectCode} • Sem {note.semester}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-lg mb-1">{note.title}</h3>
                    <p className="text-xs text-slate-500 mb-4">
                      By {note.uploaderName || 'Student'}
                      {formatBytes(note.fileSizeBytes) ? ` • ${formatBytes(note.fileSizeBytes)}` : ''}
                    </p>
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
        </>
      )}

      {viewMode === 'FOLDERS' && !folderPath.branch && notes.length === 0 && (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 text-slate-500">
          No approved resources in your university yet. Upload the first note or PYQ!
        </div>
      )}
    </div>
  );
}