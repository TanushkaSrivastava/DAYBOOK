import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { users } from '../../db/schema.js';

// 1. REGISTER (Instant Activation - No OTP Required)
export const register = async (req, res) => {
  try {
    const { name, email, password, branch, year } = req.body;

    if (!name || !email || !password || !branch || !year) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN || 'gmail.com';
    if (!email.toLowerCase().endsWith(`@${allowedDomain}`)) {
      return res.status(400).json({ error: `Only @${allowedDomain} emails are allowed.` });
    }

    const normalizedEmail = email.toLowerCase();
    const existing = await db.select().from(users).where(eq(users.email, normalizedEmail));
    if (existing.length > 0 && existing[0].isVerified) {
      return res.status(409).json({ error: 'Email is already registered.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    let userRecord;

    if (existing.length === 0) {
      const [inserted] = await db
        .insert(users)
        .values({
          name,
          email: normalizedEmail,
          passwordHash,
          branch: branch.toUpperCase(),
          year: Number(year),
          isVerified: true,
        })
        .returning();
      userRecord = inserted;
    } else {
      const [updated] = await db
        .update(users)
        .set({
          name,
          passwordHash,
          branch: branch.toUpperCase(),
          year: Number(year),
          isVerified: true,
        })
        .where(eq(users.email, normalizedEmail))
        .returning();
      userRecord = updated;
    }

    const token = jwt.sign(
      { id: userRecord.id, role: userRecord.role, branch: userRecord.branch },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.status(201).json({
      message: 'Account created successfully!',
      token,
      user: {
        id: userRecord.id,
        name: userRecord.name,
        email: userRecord.email,
        role: userRecord.role,
        branch: userRecord.branch,
        year: userRecord.year,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed.' });
  }
};

// 2. VERIFY OTP (Kept so existing auth.routes.js import stays valid)
export const verifyOtp = async (_req, res) => {
  res.json({ message: 'OTP verification is currently bypassed.' });
};

// 3. LOGIN
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await db.select().from(users).where(eq(users.email, email.toLowerCase()));

    if (result.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = result[0];
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, branch: user.branch },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        branch: user.branch,
        year: user.year,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed.' });
  }
};