import { pgTable, serial, text, integer, timestamp, boolean, pgEnum, uniqueIndex } from 'drizzle-orm/pg-core';

export const roleEnum = pgEnum('role', ['STUDENT', 'FACULTY', 'ADMIN']);
export const noteTypeEnum = pgEnum('note_type', ['NOTE', 'PYQ']);
export const statusEnum = pgEnum('status', ['PENDING', 'APPROVED', 'REJECTED']);
export const lfTypeEnum = pgEnum('lf_type', ['LOST', 'FOUND']);
export const grievanceStatusEnum = pgEnum('grievance_status', ['SUBMITTED', 'IN_REVIEW', 'RESOLVED']);

export const universities = pgTable('universities', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  shortCode: text('short_code').notNull().unique(),
  city: text('city').notNull(),
  officialDomain: text('official_domain'),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  universityId: integer('university_id').references(() => universities.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: roleEnum('role').default('STUDENT').notNull(),
  branch: text('branch').notNull(),
  semester: integer('semester').default(1).notNull(),
  year: integer('year').notNull(),
  primarySubject: text('primary_subject'),
  isVerified: boolean('is_verified').default(false).notNull(),
  isCollegeVerified: boolean('is_college_verified').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notes = pgTable('notes', {
  id: serial('id').primaryKey(),
  universityId: integer('university_id').references(() => universities.id, { onDelete: 'cascade' }),
  uploaderId: integer('uploader_id').references(() => users.id).notNull(),
  title: text('title').notNull(),
  subjectCode: text('subject_code').notNull(),
  subjectName: text('subject_name'),
  branch: text('branch').notNull(),
  semester: integer('semester').notNull(),
  year: integer('year').notNull(),
  type: noteTypeEnum('type').notNull(),
  fileUrl: text('file_url').notNull(),
  fileHash: text('file_hash'),
  fileSizeBytes: integer('file_size_bytes'),
  status: statusEnum('status').default('PENDING').notNull(),
  upvotes: integer('upvotes').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const noteUpvotes = pgTable('note_upvotes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id).notNull(),
  noteId: integer('note_id').references(() => notes.id).notNull(),
}, (table) => ({
  uniqueVote: uniqueIndex('unique_vote_idx').on(table.userId, table.noteId),
}));

export const resources = pgTable('resources', {
  id: serial('id').primaryKey(),
  universityId: integer('university_id').references(() => universities.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  type: text('type').notNull(),
  capacity: integer('capacity').notNull(),
  location: text('location'),
  isActive: boolean('is_active').default(true).notNull(),
});

export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
  resourceId: integer('resource_id').references(() => resources.id).notNull(),
  userId: integer('user_id').references(() => users.id).notNull(),
  purpose: text('purpose').notNull(),
  startTime: timestamp('start_time', { withTimezone: true }).notNull(),
  endTime: timestamp('end_time', { withTimezone: true }).notNull(),
  status: statusEnum('status').default('PENDING').notNull(),
  approvedBy: integer('approved_by').references(() => users.id),
  rejectionReason: text('rejection_reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const lostFoundItems = pgTable('lost_found_items', {
  id: serial('id').primaryKey(),
  universityId: integer('university_id').references(() => universities.id, { onDelete: 'cascade' }),
  userId: integer('user_id').references(() => users.id).notNull(),
  type: lfTypeEnum('type').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  location: text('location').notNull(),
  imageUrl: text('image_url').notNull(),
  embedding: text('embedding'),
  isResolved: boolean('is_resolved').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const grievances = pgTable('grievances', {
  id: serial('id').primaryKey(),
  universityId: integer('university_id').references(() => universities.id, { onDelete: 'cascade' }),
  trackingId: text('tracking_id').notNull().unique(),
  pinHash: text('pin_hash').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  status: grievanceStatusEnum('status').default('SUBMITTED').notNull(),
  adminResponse: text('admin_response'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});