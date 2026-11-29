import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { Resend } from 'resend';
import { db } from '../../config/db.js';
import { redis } from '../../config/redis.js';
import { users } from '../../db/schema.js';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

// 1. REGISTER & SEND OTP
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

    const existing = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
    if (existing.length > 0 && existing[0].isVerified) {
      return res.status(409).json({ error: 'Email is already registered.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    if (existing.length === 0) {
      await db.insert(users).values({
        name,
        email: email.toLowerCase(),
        passwordHash,
        branch: branch.toUpperCase(),
        year: Number(year),
        isVerified: false,
      });
    } else {
      await db.update(users)
        .set({ name, passwordHash, branch: branch.toUpperCase(), year: Number(year) })
        .where(eq(users.email, email.toLowerCase()));
    }

    // Generate 6-digit OTP & store in Redis for 10 mins (600s)
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    await redis.set(`otp:${email.toLowerCase()}`, otp, 'EX', 600);

    if (resend) {
      await resend.emails.send({
        from: 'Campus Hub <onboarding@resend.dev>',
        to: email,
        subject: 'Your Campus Resource Hub Verification Code',
        html: `<p>Your 6-digit verification code is <strong>${otp}</strong>. It expires in 10 minutes.</p>`,
      });
    } else {
      console.log(`\n🔑 [DEV MODE OTP] for ${email}: ${otp}\n`);
    }

    res.status(201).json({ message: 'OTP sent! Check your email (or terminal in dev mode).' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed.' });
  }
};

// 2. VERIFY OTP
export const verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    const savedOtp = await redis.get(`otp:${email.toLowerCase()}`);

    if (!savedOtp || savedOtp !== otp) {
      return res.status(400).json({ error: 'Invalid or expired OTP.' });
    }

    await db.update(users)
      .set({ isVerified: true })
      .where(eq(users.email, email.toLowerCase()));

    await redis.del(`otp:${email.toLowerCase()}`);

    res.json({ message: 'Email verified successfully! You can now log in.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'OTP verification failed.' });
  }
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
    if (!user.isVerified) {
      return res.status(403).json({ error: 'Please verify your email OTP first.' });
    }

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
      user: { id: user.id, name: user.name, email: user.email, role: user.role, branch: user.branch, year: user.year },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed.' });
  }
};