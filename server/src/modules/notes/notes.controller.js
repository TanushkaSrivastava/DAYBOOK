import { eq, and, ilike, desc, sql } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { notes, noteUpvotes, users } from '../../db/schema.js';
import { uploadToCloudinary } from '../../config/cloudinary.js';

// 1. UPLOAD NOTE OR PYQ
export const uploadNote = async (req, res) => {
  try {
    const { title, subjectCode, branch, semester, year, type } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: 'PDF or document file is required.' });
    }
    if (!title || !subjectCode || !branch || !semester || !year || !type) {
      return res.status(400).json({ error: 'All metadata fields are required.' });
    }

    const cloudResult = await uploadToCloudinary(req.file.buffer);
    const initialStatus = ['FACULTY', 'ADMIN'].includes(req.user.role) ? 'APPROVED' : 'PENDING';

    const [created] = await db.insert(notes).values({
      uploaderId: req.user.id,
      title,
      subjectCode: subjectCode.toUpperCase(),
      branch: branch.toUpperCase(),
      semester: Number(semester),
      year: Number(year),
      type: type.toUpperCase(), // 'NOTE' or 'PYQ'
      fileUrl: cloudResult.secure_url,
      status: initialStatus,
    }).returning();

    res.status(201).json({
      message: initialStatus === 'APPROVED'
        ? 'Published directly!'
        : 'Uploaded! Waiting for Admin/Faculty approval.',
      note: created,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to upload note.' });
  }
};

// 2. GET APPROVED NOTES (WITH FILTERS)
export const getNotes = async (req, res) => {
  try {
    const { branch, semester, type, search } = req.query;

    const conditions = [eq(notes.status, 'APPROVED')];
    if (branch) conditions.push(eq(notes.branch, branch.toUpperCase()));
    if (semester) conditions.push(eq(notes.semester, Number(semester)));
    if (type) conditions.push(eq(notes.type, type.toUpperCase()));
    if (search) conditions.push(ilike(notes.title, `%${search}%`));

    const feed = await db
      .select({
        id: notes.id,
        title: notes.title,
        subjectCode: notes.subjectCode,
        branch: notes.branch,
        semester: notes.semester,
        year: notes.year,
        type: notes.type,
        fileUrl: notes.fileUrl,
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

    const existing = await db
      .select()
      .from(noteUpvotes)
      .where(and(eq(noteUpvotes.userId, userId), eq(noteUpvotes.noteId, noteId)));

    if (existing.length > 0) {
      // Remove upvote
      await db.delete(noteUpvotes).where(eq(noteUpvotes.id, existing[0].id));
      const [updated] = await db
        .update(notes)
        .set({ upvotes: sql`${notes.upvotes} - 1` })
        .where(eq(notes.id, noteId))
        .returning({ upvotes: notes.upvotes });

      return res.json({ upvoted: false, upvotes: updated.upvotes });
    } else {
      // Add upvote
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
      .where(eq(notes.status, 'PENDING'))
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
    const { status } = req.body; // 'APPROVED' or 'REJECTED'

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Status must be APPROVED or REJECTED.' });
    }

    const [updated] = await db
      .update(notes)
      .set({ status })
      .where(eq(notes.id, noteId))
      .returning();

    res.json({ message: `Note ${status.toLowerCase()}.`, note: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Moderation failed.' });
  }
};