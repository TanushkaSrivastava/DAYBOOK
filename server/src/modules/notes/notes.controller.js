import crypto from 'crypto';
import sharp from 'sharp';
import { eq, and, ilike, desc, sql } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { notes, noteUpvotes, users } from '../../db/schema.js';
import { uploadToCloudinary } from '../../config/cloudinary.js';

// Helper: Compress image buffers (JPG/PNG/WebP) before Cloudinary upload
const optimizeBufferIfImage = async (file) => {
  if (!file.mimetype.startsWith('image/')) {
    return file.buffer;
  }
  return sharp(file.buffer)
    .rotate() // Auto-orient phone camera scans
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
};

// 1. UPLOAD NOTE OR PYQ (WITH COMPRESSION + SHA-256 DEDUPLICATION)
export const uploadNote = async (req, res) => {
  try {
    const { title, subjectCode, subjectName, branch, semester, year, type } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: 'PDF or image document file is required.' });
    }
    if (!title || !subjectCode || !branch || !semester || !year || !type) {
      return res.status(400).json({ error: 'All metadata fields are required.' });
    }

    // 1. Compress image scans before hashing/uploading
    const processedBuffer = await optimizeBufferIfImage(req.file);
    const fileSizeBytes = processedBuffer.length;

    // 2. Compute SHA-256 hash to prevent duplicate uploads inside the same university
    const fileHash = crypto.createHash('sha256').update(processedBuffer).digest('hex');

    const [duplicate] = await db
      .select({ id: notes.id, title: notes.title, fileUrl: notes.fileUrl, status: notes.status })
      .from(notes)
      .where(and(eq(notes.universityId, req.user.universityId), eq(notes.fileHash, fileHash)))
      .limit(1);

    if (duplicate) {
      return res.status(409).json({
        error: `Duplicate file detected! "${duplicate.title}" is already uploaded in your campus repository (${duplicate.status}).`,
      });
    }

    // 3. Organize Cloudinary path by University -> Branch -> Semester
    const folderPath = `campus-hub/uni-${req.user.universityId}/${branch.toUpperCase()}/sem-${semester}`;
    const cloudResult = await uploadToCloudinary(processedBuffer, folderPath);
    const initialStatus = ['FACULTY', 'ADMIN'].includes(req.user.role) ? 'APPROVED' : 'PENDING';

    const [created] = await db.insert(notes).values({
      universityId: req.user.universityId,
      uploaderId: req.user.id,
      title: title.trim(),
      subjectCode: subjectCode.trim().toUpperCase(),
      subjectName: subjectName ? subjectName.trim() : null,
      branch: branch.toUpperCase(),
      semester: Number(semester),
      year: Number(year),
      type: type.toUpperCase(),
      fileUrl: cloudResult.secure_url,
      fileHash,
      fileSizeBytes,
      status: initialStatus,
    }).returning();

    res.status(201).json({
      message: initialStatus === 'APPROVED'
        ? 'Published directly!'
        : 'Uploaded & compressed! Waiting for Admin/Faculty approval.',
      note: created,
    });
  } catch (err) {
    console.error('uploadNote error:', err);
    res.status(500).json({ error: 'Failed to upload note.' });
  }
};

// 2. GET APPROVED NOTES (WITH FOLDER & SEARCH FILTERS)
export const getNotes = async (req, res) => {
  try {
    const { branch, semester, subjectCode, type, search } = req.query;

    const conditions = [
      eq(notes.universityId, req.user.universityId),
      eq(notes.status, 'APPROVED'),
    ];
    if (branch) conditions.push(eq(notes.branch, branch.toUpperCase()));
    if (semester) conditions.push(eq(notes.semester, Number(semester)));
    if (subjectCode) conditions.push(eq(notes.subjectCode, subjectCode.toUpperCase()));
    if (type) conditions.push(eq(notes.type, type.toUpperCase()));
    if (search) conditions.push(ilike(notes.title, `%${search}%`));

    const feed = await db
      .select({
        id: notes.id,
        title: notes.title,
        subjectCode: notes.subjectCode,
        subjectName: notes.subjectName,
        branch: notes.branch,
        semester: notes.semester,
        year: notes.year,
        type: notes.type,
        fileUrl: notes.fileUrl,
        fileSizeBytes: notes.fileSizeBytes,
        upvotes: notes.upvotes,
        createdAt: notes.createdAt,
        uploaderName: users.name,
      })
      .from(notes)
      .leftJoin(users, eq(notes.uploaderId, users.id))
      .where(and(...conditions))
      .orderBy(desc(notes.upvotes), desc(notes.createdAt));

    res.json({ notes: feed });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch notes.' });
  }
};

// 3. TOGGLE UPVOTE (ATOMIC)
export const toggleUpvote = async (req, res) => {
  try {
    const noteId = Number(req.params.id);
    const userId = req.user.id;

    const [targetNote] = await db
      .select({ id: notes.id })
      .from(notes)
      .where(and(eq(notes.id, noteId), eq(notes.universityId, req.user.universityId)));

    if (!targetNote) {
      return res.status(404).json({ error: 'Note not found in your university.' });
    }

    const existing = await db
      .select()
      .from(noteUpvotes)
      .where(and(eq(noteUpvotes.userId, userId), eq(noteUpvotes.noteId, noteId)));

    if (existing.length > 0) {
      await db.delete(noteUpvotes).where(eq(noteUpvotes.id, existing[0].id));
      const [updated] = await db
        .update(notes)
        .set({ upvotes: sql`${notes.upvotes} - 1` })
        .where(eq(notes.id, noteId))
        .returning({ upvotes: notes.upvotes });

      return res.json({ upvoted: false, upvotes: updated.upvotes });
    } else {
      await db.insert(noteUpvotes).values({ userId, noteId });
      const [updated] = await db
        .update(notes)
        .set({ upvotes: sql`${notes.upvotes} + 1` })
        .where(eq(notes.id, noteId))
        .returning({ upvotes: notes.upvotes });

      return res.json({ upvoted: true, upvotes: updated.upvotes });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Upvote failed.' });
  }
};

// 4. GET PENDING NOTES (ADMIN / FACULTY)
export const getPendingNotes = async (req, res) => {
  try {
    const pending = await db
      .select()
      .from(notes)
      .where(and(eq(notes.universityId, req.user.universityId), eq(notes.status, 'PENDING')))
      .orderBy(desc(notes.createdAt));

    res.json({ pending });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch pending queue.' });
  }
};

// 5. APPROVE OR REJECT NOTE (ADMIN / FACULTY)
export const moderateNote = async (req, res) => {
  try {
    const noteId = Number(req.params.id);
    const { status } = req.body;

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Status must be APPROVED or REJECTED.' });
    }

    const [updated] = await db
      .update(notes)
      .set({ status })
      .where(and(eq(notes.id, noteId), eq(notes.universityId, req.user.universityId)))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: 'Note not found in your university.' });
    }

    res.json({ message: `Note ${status.toLowerCase()}.`, note: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Moderation failed.' });
  }
};