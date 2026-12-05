import { eq, and, ilike, or, desc } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { lostFoundItems, users } from '../../db/schema.js';
import { uploadToCloudinary } from '../../config/cloudinary.js';

// 1. REPORT LOST OR FOUND ITEM + UNIVERSITY-SCOPED AUTO-MATCH SUGGESTIONS
export const reportItem = async (req, res) => {
  try {
    const { type, title, description, location } = req.body;
    if (!type || !title || !description || !location) {
      return res.status(400).json({ error: 'type, title, description, and location are required.' });
    }

    const upperType = type.toUpperCase();
    if (!['LOST', 'FOUND'].includes(upperType)) {
      return res.status(400).json({ error: 'type must be LOST or FOUND.' });
    }

    let imageUrl = 'https://placehold.co/600x400?text=No+Image';
    if (req.file) {
      const cloudResult = await uploadToCloudinary(req.file.buffer, 'campus-hub/lost-found');
      imageUrl = cloudResult.secure_url;
    }

    const [item] = await db.insert(lostFoundItems).values({
      universityId: req.user.universityId,
      userId: req.user.id,
      type: upperType,
      title,
      description,
      location,
      imageUrl,
    }).returning();

    // Auto-suggest opposite-type unresolved items within the SAME university only
    const oppositeType = upperType === 'LOST' ? 'FOUND' : 'LOST';
    const keyword = title.split(' ')[0];
    const potentialMatches = await db
      .select()
      .from(lostFoundItems)
      .where(
        and(
          eq(lostFoundItems.universityId, req.user.universityId),
          eq(lostFoundItems.type, oppositeType),
          eq(lostFoundItems.isResolved, false),
          or(
            ilike(lostFoundItems.title, `%${keyword}%`),
            ilike(lostFoundItems.location, `%${location}%`)
          )
        )
      )
      .limit(5);

    res.status(201).json({
      message: `${upperType} item posted.`,
      item,
      potentialMatches,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to report item.' });
  }
};

// 2. LIST & FILTER ITEMS (UNIVERSITY-SCOPED)
export const getItems = async (req, res) => {
  try {
    const { type, resolved, search } = req.query;
    const conditions = [eq(lostFoundItems.universityId, req.user.universityId)];

    if (type) conditions.push(eq(lostFoundItems.type, type.toUpperCase()));
    if (resolved !== undefined) conditions.push(eq(lostFoundItems.isResolved, resolved === 'true'));
    if (search) {
      conditions.push(
        or(
          ilike(lostFoundItems.title, `%${search}%`),
          ilike(lostFoundItems.location, `%${search}%`)
        )
      );
    }

    const items = await db
      .select({
        id: lostFoundItems.id,
        type: lostFoundItems.type,
        title: lostFoundItems.title,
        description: lostFoundItems.description,
        location: lostFoundItems.location,
        imageUrl: lostFoundItems.imageUrl,
        isResolved: lostFoundItems.isResolved,
        createdAt: lostFoundItems.createdAt,
        reporterName: users.name,
      })
      .from(lostFoundItems)
      .leftJoin(users, eq(lostFoundItems.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(lostFoundItems.createdAt));

    res.json({ items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch items.' });
  }
};

// 3. MARK ITEM RESOLVED (REPORTER OR ADMIN - SAME UNIVERSITY ONLY)
export const resolveItem = async (req, res) => {
  try {
    const itemId = Number(req.params.id);
    const [existing] = await db
      .select()
      .from(lostFoundItems)
      .where(and(eq(lostFoundItems.id, itemId), eq(lostFoundItems.universityId, req.user.universityId)));

    if (!existing) return res.status(404).json({ error: 'Item not found in your university.' });
    if (existing.userId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Only the original reporter or an Admin can resolve this item.' });
    }

    const [updated] = await db
      .update(lostFoundItems)
      .set({ isResolved: true })
      .where(eq(lostFoundItems.id, itemId))
      .returning();

    res.json({ message: 'Item marked as resolved.', item: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to resolve item.' });
  }
};