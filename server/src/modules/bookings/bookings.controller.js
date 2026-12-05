import { eq, desc, and } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { resources, bookings, users } from '../../db/schema.js';

// 1. GET ALL ACTIVE LABS / ROOMS / EQUIPMENT (UNIVERSITY-SCOPED)
export const getResources = async (req, res) => {
  try {
    const list = await db
      .select()
      .from(resources)
      .where(and(eq(resources.universityId, req.user.universityId), eq(resources.isActive, true)));
    res.json({ resources: list });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch resources.' });
  }
};

// 2. CREATE A NEW LAB / ROOM (ADMIN ONLY - UNIVERSITY-SCOPED)
export const createResource = async (req, res) => {
  try {
    const { name, type, capacity, location } = req.body;
    if (!name || !type) {
      return res.status(400).json({ error: 'Name and type (LAB, HALL, EQUIPMENT) are required.' });
    }

    const [created] = await db.insert(resources).values({
      universityId: req.user.universityId,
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

// 3. BOOK A SLOT (UNIVERSITY-VERIFIED + GIST DOUBLE-BOOKING PROTECTION)
export const createBooking = async (req, res) => {
  try {
    const { resourceId, startTime, endTime, purpose } = req.body;

    if (!resourceId || !startTime || !endTime || !purpose) {
      return res.status(400).json({ error: 'resourceId, startTime, endTime, and purpose are required.' });
    }

    // Ensure the lab/hall belongs to the user's university
    const [resource] = await db
      .select({ id: resources.id })
      .from(resources)
      .where(and(eq(resources.id, Number(resourceId)), eq(resources.universityId, req.user.universityId)));

    if (!resource) {
      return res.status(404).json({ error: 'Resource not found in your university.' });
    }

    const start = new Date(startTime);
    const end = new Date(endTime);

    if (isNaN(start) || isNaN(end) || start >= end) {
      return res.status(400).json({ error: 'Invalid time range. endTime must be after startTime.' });
    }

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
    if (err.code === '23P01' || err.cause?.code === '23P01') {
      return res.status(409).json({
        error: 'Time slot conflict! This room/lab is already booked or pending approval for that time range.',
      });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to create booking.' });
  }
};

// 4. GET BOOKINGS (UNIVERSITY-SCOPED)
export const getBookings = async (req, res) => {
  try {
    const { resourceId } = req.query;

    const conditions = [eq(resources.universityId, req.user.universityId)];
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
      .innerJoin(resources, eq(bookings.resourceId, resources.id))
      .leftJoin(users, eq(bookings.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(bookings.startTime));

    res.json({ bookings: list });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch bookings.' });
  }
};

// 5. APPROVE / REJECT / CANCEL BOOKING (UNIVERSITY-SCOPED)
export const updateBookingStatus = async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const { status } = req.body;

    if (!['APPROVED', 'REJECTED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }

    if (req.user.role === 'STUDENT' && status !== 'CANCELLED') {
      return res.status(403).json({ error: 'Students can only cancel their own bookings.' });
    }

    // Verify booking belongs to a resource in the user's university
    const [existing] = await db
      .select({ id: bookings.id, userId: bookings.userId })
      .from(bookings)
      .innerJoin(resources, eq(bookings.resourceId, resources.id))
      .where(and(eq(bookings.id, bookingId), eq(resources.universityId, req.user.universityId)));

    if (!existing) {
      return res.status(404).json({ error: 'Booking not found in your university.' });
    }

    if (req.user.role === 'STUDENT' && existing.userId !== req.user.id) {
      return res.status(403).json({ error: 'You can only cancel your own bookings.' });
    }

    const [updated] = await db
      .update(bookings)
      .set({ status })
      .where(eq(bookings.id, bookingId))
      .returning();

    res.json({ message: `Booking ${status.toLowerCase()}.`, booking: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update booking status.' });
  }
};