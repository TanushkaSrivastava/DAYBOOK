# Campus Resource Hub

A full-stack campus utility platform featuring academic resource sharing, conflict-free lab/room reservations, automated lost-and-found matching, and cryptographically anonymous grievance tracking.

## Tech Stack
- **Backend:** Node.js, Express.js, Drizzle ORM
- **Database & Cache:** PostgreSQL (Neon with `btree_gist` exclusion constraints), Upstash Redis
- **Storage & Security:** Cloudinary, JWT Authentication, Role-Based Access Control (Student, Faculty, Admin), SHA-256 & `bcryptjs`

## Core Modules (Backend Completed)
1. **Authentication & RBAC (`/api/auth`):** JWT login/registration with Student, Faculty, and Admin role guards.
2. **Notes & PYQ Repository (`/api/notes`):** Cloudinary file uploads, faculty/admin moderation queue, branch/semester filtering, and atomic upvoting.
3. **Lab & Room Booking (`/api/bookings`):** Database-level double-booking prevention using PostgreSQL `EXCLUDE USING gist` range constraints (`23P01` conflict handling).
4. **Lost & Found Matching (`/api/lost-found`):** Item reporting with automatic keyword and location matching against unresolved opposite-type posts.
5. **Anonymous Grievances (`/api/grievances`):** Zero-identity storage using one-time `GRV-*` tracking IDs and hashed PIN verification.