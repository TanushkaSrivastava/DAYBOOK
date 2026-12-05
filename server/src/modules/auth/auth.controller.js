import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { redis } from '../../config/redis.js';
import { users, universities } from '../../db/schema.js';
import { sendOtpEmail } from '../../utils/mailer.js';

const DEFAULT_UNIVERSITIES = [
  {
    name: 'Galgotias University, Greater Noida',
    shortCode: 'GU',
    city: 'Greater Noida',
    officialDomain: 'galgotiasuniversity.edu.in',
  },
  {
    name: 'Noida Institute of Engineering and Technology (NIET)',
    shortCode: 'NIET',
    city: 'Greater Noida',
    officialDomain: 'niet.co.in',
  },
  {
    name: 'Sharda University, Greater Noida',
    shortCode: 'SHARDA',
    city: 'Greater Noida',
    officialDomain: 'sharda.ac.in',
  },
];

// Helper: Ensure default universities exist in DB
const ensureUniversities = async () => {
  let list = await db.select().from(universities);
  if (list.length === 0) {
    list = await db.insert(universities).values(DEFAULT_UNIVERSITIES).returning();
  }
  return list;
};

// 0. LIST PREDEFINED UNIVERSITIES
export const getUniversities = async (_req, res) => {
  try {
    const list = await ensureUniversities();
    res.json({ universities: list.filter((u) => u.isActive) });
  } catch (err) {
    console.error('getUniversities error:', err);
    res.status(500).json({ error: err.message || 'Failed to load universities.' });
  }
};

// 1. REGISTER & SEND OTP (Accepts ANY email domain)
export const register = async (req, res) => {
  try {
    const { name, email, password, universityId, branch, semester, subject } = req.body;

    if (!name || !email || !password || !universityId || !branch || !semester) {
      return res.status(400).json({ error: 'Name, email, password, university, branch, and semester are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    // Auto-seed universities if table is empty so fallback ID 1 always resolves
    await ensureUniversities();

    const uniList = await db.select().from(universities).where(eq(universities.id, Number(universityId)));
    if (uniList.length === 0) {
      return res.status(400).json({ error: 'Please select a valid university.' });
    }
    const university = uniList[0];

    const existing = await db.select().from(users).where(eq(users.email, normalizedEmail));
    if (existing.length > 0 && existing[0].isVerified) {
      return res.status(409).json({ error: 'This email is already registered. Please sign in.' });
    }

    const semNum = Number(semester);
    const derivedYear = Math.ceil(semNum / 2);
    // Any email domain is allowed; official domain simply earns a verified badge
    const isCollegeVerified = university.officialDomain
      ? normalizedEmail.endsWith(`@${university.officialDomain.toLowerCase()}`)
      : false;

    const passwordHash = await bcrypt.hash(password, 10);

    const payload = {
      universityId: university.id,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      branch: branch.toUpperCase(),
      semester: semNum,
      year: derivedYear,
      primarySubject: subject ? subject.trim() : null,
      isVerified: false,
      isCollegeVerified,
    };

    if (existing.length === 0) {
      await db.insert(users).values(payload);
    } else {
      await db.update(users).set(payload).where(eq(users.email, normalizedEmail));
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    await redis.set(`otp:${normalizedEmail}`, otp, 'EX', 600);
    await redis.set(`otp_cooldown:${normalizedEmail}`, '1', 'EX', 60);

    try {
      await sendOtpEmail({ to: normalizedEmail, otp, purpose: 'Account Verification' });
    } catch (mailErr) {
      console.warn('SMTP send failed, falling back to terminal OTP:', mailErr.message);
      console.log(`\n🔑 [FALLBACK OTP] for ${normalizedEmail}: ${otp}\n`);
    }

    res.status(201).json({
      message: 'Verification OTP sent! Check your email or backend terminal.',
      email: normalizedEmail,
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: `Registration failed: ${err.message}` });
  }
};

// 2. VERIFY OTP & ISSUE JWT
export const verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ error: 'Email and 6-digit OTP are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const savedOtp = await redis.get(`otp:${normalizedEmail}`);

    if (!savedOtp || savedOtp !== otp.trim()) {
      return res.status(400).json({ error: 'Invalid or expired OTP.' });
    }

    const [updatedUser] = await db
      .update(users)
      .set({ isVerified: true })
      .where(eq(users.email, normalizedEmail))
      .returning();

    await redis.del(`otp:${normalizedEmail}`);

    const [uni] = updatedUser.universityId
      ? await db.select().from(universities).where(eq(universities.id, updatedUser.universityId))
      : [null];

    const token = jwt.sign(
      {
        id: updatedUser.id,
        role: updatedUser.role,
        branch: updatedUser.branch,
        universityId: updatedUser.universityId,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.json({
      message: 'Email verified successfully!',
      token,
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        branch: updatedUser.branch,
        semester: updatedUser.semester,
        year: updatedUser.year,
        primarySubject: updatedUser.primarySubject,
        isCollegeVerified: updatedUser.isCollegeVerified,
        universityId: updatedUser.universityId,
        universityName: uni?.name || 'Campus Hub',
        universityCode: uni?.shortCode || 'CAMPUS',
      },
    });
  } catch (err) {
    console.error('verifyOtp error:', err);
    res.status(500).json({ error: `OTP verification failed: ${err.message}` });
  }
};

// 3. RESEND OTP
export const resendOtp = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    const normalizedEmail = email.trim().toLowerCase();
    const cooldown = await redis.get(`otp_cooldown:${normalizedEmail}`);
    if (cooldown) {
      return res.status(429).json({ error: 'Please wait 60 seconds before requesting another OTP.' });
    }

    const existing = await db.select().from(users).where(eq(users.email, normalizedEmail));
    if (existing.length === 0) {
      return res.status(404).json({ error: 'No account found with this email.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    await redis.set(`otp:${normalizedEmail}`, otp, 'EX', 600);
    await redis.set(`otp_cooldown:${normalizedEmail}`, '1', 'EX', 60);

    try {
      await sendOtpEmail({ to: normalizedEmail, otp, purpose: 'Account Verification' });
    } catch {
      console.log(`\n🔑 [FALLBACK OTP] for ${normalizedEmail}: ${otp}\n`);
    }

    res.json({ message: 'A new OTP has been sent.' });
  } catch (err) {
    console.error('resendOtp error:', err);
    res.status(500).json({ error: 'Could not resend OTP.' });
  }
};

// 4. LOGIN
export const login = async (req, res) => {
  try {
    const { email, password, universityId } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const result = await db.select().from(users).where(eq(users.email, normalizedEmail));

    if (result.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = result[0];

    if (universityId && user.universityId && Number(universityId) !== user.universityId) {
      return res.status(403).json({ error: 'This account is registered under a different university.' });
    }

    if (!user.isVerified) {
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      await redis.set(`otp:${normalizedEmail}`, otp, 'EX', 600);
      try {
        await sendOtpEmail({ to: normalizedEmail, otp, purpose: 'Account Verification' });
      } catch {
        console.log(`\n🔑 [FALLBACK OTP] for ${normalizedEmail}: ${otp}\n`);
      }
      return res.status(403).json({
        error: 'Please verify your email OTP first. A fresh code has been sent.',
        requiresVerification: true,
        email: normalizedEmail,
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const [uni] = user.universityId
      ? await db.select().from(universities).where(eq(universities.id, user.universityId))
      : [null];

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
        branch: user.branch,
        universityId: user.universityId,
      },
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
        semester: user.semester,
        year: user.year,
        primarySubject: user.primarySubject,
        isCollegeVerified: user.isCollegeVerified,
        universityId: user.universityId,
        universityName: uni?.name || 'Campus Hub',
        universityCode: uni?.shortCode || 'CAMPUS',
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: `Login failed: ${err.message}` });
  }
};

// 5. FORGOT PASSWORD
export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await db.select().from(users).where(eq(users.email, normalizedEmail));
    if (existing.length === 0) {
      return res.status(404).json({ error: 'No account found with this email.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    await redis.set(`reset:${normalizedEmail}`, otp, 'EX', 600);

    try {
      await sendOtpEmail({ to: normalizedEmail, otp, purpose: 'Password Reset' });
    } catch {
      console.log(`\n🔑 [FALLBACK RESET OTP] for ${normalizedEmail}: ${otp}\n`);
    }

    res.json({ message: 'Password reset code sent! Check your email or backend terminal.' });
  } catch (err) {
    console.error('forgotPassword error:', err);
    res.status(500).json({ error: 'Could not send reset code.' });
  }
};

// 6. RESET PASSWORD
export const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword) {
      return res.status(400).json({ error: 'Email, reset code, and new password are required.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const savedOtp = await redis.get(`reset:${normalizedEmail}`);
    if (!savedOtp || savedOtp !== otp.trim()) {
      return res.status(400).json({ error: 'Invalid or expired reset code.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await db
      .update(users)
      .set({ passwordHash, isVerified: true })
      .where(eq(users.email, normalizedEmail));

    await redis.del(`reset:${normalizedEmail}`);

    res.json({ message: 'Password updated successfully! You can now sign in.' });
  } catch (err) {
    console.error('resetPassword error:', err);
    res.status(500).json({ error: 'Password reset failed.' });
  }
};

// 7. GET CURRENT USER PROFILE
export const getMe = async (req, res) => {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.user.id));
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const [uni] = user.universityId
      ? await db.select().from(universities).where(eq(universities.id, user.universityId))
      : [null];

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        branch: user.branch,
        semester: user.semester,
        year: user.year,
        primarySubject: user.primarySubject,
        isCollegeVerified: user.isCollegeVerified,
        universityId: user.universityId,
        universityName: uni?.name || 'Campus Hub',
        universityCode: uni?.shortCode || 'CAMPUS',
      },
    });
  } catch (err) {
    console.error('getMe error:', err);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
};