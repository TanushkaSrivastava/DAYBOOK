import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { eq, desc } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { grievances } from '../../db/schema.js';

// 1. SUBMIT ANONYMOUS GRIEVANCE (NO USER ID STORED)
export const submitGrievance = async (req, res) => {
  try {
    const { category, description, pin } = req.body;
    if (!category || !description || !pin) {
      return res.status(400).json({ error: 'category, description, and a secret pin are required.' });
    }

    const trackingId = `GRV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const pinHash = await bcrypt.hash(String(pin), 10);

    const [created] = await db.insert(grievances).values({
      trackingId,
      pinHash,
      category: category.toUpperCase(),
      description,
    }).returning({
      id: grievances.id,
      trackingId: grievances.trackingId,
      category: grievances.category,
      status: grievances.status,
      createdAt: grievances.createdAt,
    });

    res.status(201).json({
      message: 'Grievance submitted anonymously. Save your trackingId and PIN to check status later.',
      grievance: created,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to submit grievance.' });
  }
};

// 2. TRACK GRIEVANCE ANONYMOUSLY USING TRACKING ID + PIN
export const trackGrievance = async (req, res) => {
  try {
    const { trackingId, pin } = req.body;
    if (!trackingId || !pin) {
      return res.status(400).json({ error: 'trackingId and pin are required.' });
    }

    const [record] = await db
      .select()
      .from(grievances)
      .where(eq(grievances.trackingId, trackingId.trim().toUpperCase()));

    if (!record) return res.status(404).json({ error: 'Grievance not found.' });

    const isValid = await bcrypt.compare(String(pin), record.pinHash);
    if (!isValid) return res.status(401).json({ error: 'Invalid PIN.' });

    res.json({
      grievance: {
        trackingId: record.trackingId,
        category: record.category,
        description: record.description,
        status: record.status,
        adminResponse: record.adminResponse,
        createdAt: record.createdAt,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to track grievance.' });
  }
};

// 3. LIST ALL GRIEVANCES (ADMIN ONLY)
export const getAllGrievances = async (req, res) => {
  try {
    const list = await db
      .select({
        id: grievances.id,
        trackingId: grievances.trackingId,
        category: grievances.category,
        description: grievances.description,
        status: grievances.status,
        adminResponse: grievances.adminResponse,
        createdAt: grievances.createdAt,
      })
      .from(grievances)
      .orderBy(desc(grievances.createdAt));

    res.json({ grievances: list });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch grievances.' });
  }
};

// 4. UPDATE STATUS / RESPOND (ADMIN ONLY)
export const respondToGrievance = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status, adminResponse } = req.body;

    if (!['IN_REVIEW', 'RESOLVED'].includes(status)) {
      return res.status(400).json({ error: 'Status must be IN_REVIEW or RESOLVED.' });
    }

    const [updated] = await db
      .update(grievances)
      .set({ status, adminResponse: adminResponse || null })
      .where(eq(grievances.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Grievance not found.' });

    res.json({ message: 'Grievance updated.', grievance: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update grievance.' });
  }
};