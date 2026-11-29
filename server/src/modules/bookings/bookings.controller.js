import { eq, desc, and, gte } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { resources, bookings, users } from '../../db/schema.js';

// 1. GET ALL ACTIVE LABS / ROOMS / EQUIPMENT
export const getResources = async (req, res) => {
  try {
    const list = await db
      .select()
      .from(resources)
      .where(eq(resources.isActive, true));
    res.json({ resources: list });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch resources.' });
  }
};

// 2. CREATE A NEW LAB / ROOM (ADMIN ONLY)
export const createResource = async (req, res) => {
  try {
    const { name, type, capacity, location } = req.body;
    if (!name || !type) {
      return res.status(400).json({ error: 'Name and type (LAB, HALL, EQUIPMENT) are required.' });
    }

    const [created] = await db.insert(resources).values({
      name,
      type: type.toUpperCase(),
      capacity: capacity ? Number(capacity) : null,
      location: location || null,
    }).returning();

    res.status(201).json({ message: 'Resource added.', resource: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create resource.' });
  }
};

// 3. BOOK A SLOT (WITH GIST DOUBLE-BOOKING PROTECTION)
export const createBooking = async (req, res) => {
  try {
    const { resourceId, startTime, endTime, purpose } = req.body;

    if (!resourceId || !startTime || !endTime || !purpose) {
      return res.status(400).json({ error: 'resourceId, startTime, endTime, and purpose are required.' });
    }

    const start = new Date(startTime);
    const end = new Date(endTime);

    if (isNaN(start) || isNaN(end) || start >= end) {
      return res.status(400).json({ error: 'Invalid time range. endTime must be after startTime.' });
    }

    // Faculty & Admin bookings auto-approve; Student bookings start as PENDING
    const status = ['FACULTY', 'ADMIN'].includes(req.user.role) ? 'APPROVED' : 'PENDING';

    const [booking] = await db.insert(bookings).values({
      resourceId: Number(resourceId),
      userId: req.user.id,
      startTime: start,
      endTime: end,
      purpose,
      status,
    }).returning();

    res.status(201).json({
      message: status === 'APPROVED'
        ? 'Slot booked and confirmed!'
        : 'Booking requested! Slot is locked pending Admin/Faculty approval.',
      booking,
    });
  } catch (err) {
    // PostgreSQL Exclusion Constraint Violation (23P01) = Overlapping time slot
    if (err.code === '23P01' || err.cause?.code === '23P01') {
      return res.status(409).json({
        error: 'Time slot conflict! This room/lab is already booked or pending approval for that time range.',
      });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to create booking.' });
  }
};

// 4. GET MY BOOKINGS (OR ALL UPCOMING BOOKINGS FOR A RESOURCE)
export const getBookings = async (req, res) => {
  try {
    const { resourceId } = req.query;

    const conditions = [];
    if (resourceId) {
      conditions.push(eq(bookings.resourceId, Number(resourceId)));
    } else if (req.user.role === 'STUDENT') {
      conditions.push(eq(bookings.userId, req.user.id));
    }

    const list = await db
      .select({
        id: bookings.id,
        resourceId: bookings.resourceId,
        resourceName: resources.name,
        userName: users.name,
        startTime: bookings.startTime,
        endTime: bookings.endTime,
        purpose: bookings.purpose,
        status: bookings.status,
      })
      .from(bookings)
      .leftJoin(resources, eq(bookings.resourceId, resources.id))
      .leftJoin(users, eq(bookings.userId, users.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(bookings.startTime));

    res.json({ bookings: list });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch bookings.' });
  }
};

// 5. APPROVE / REJECT / CANCEL BOOKING
export const updateBookingStatus = async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const { status } = req.body; // 'APPROVED', 'REJECTED', or 'CANCELLED'

    if (!['APPROVED', 'REJECTED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }

    // Students can only cancel their own bookings
    if (req.user.role === 'STUDENT' && status !== 'CANCELLED') {
      return res.status(403).json({ error: 'Students can only cancel their own bookings.' });
    }

    const condition = req.user.role === 'STUDENT'
      ? and(eq(bookings.id, bookingId), eq(bookings.userId, req.user.id))
      : eq(bookings.id, bookingId);

    const [updated] = await db
      .update(bookings)
      .set({ status })
      .where(condition)
      .returning();

    if (!updated) {
      return res.status(404).json({ error: 'Booking not found or unauthorized.' });
    }

    res.json({ message: `Booking ${status.toLowerCase()}.`, booking: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update booking status.' });
  }
};