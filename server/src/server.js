import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import authRoutes from './modules/auth/auth.routes.js';
import notesRoutes from './modules/notes/notes.routes.js';
import bookingsRoutes from './modules/bookings/bookings.routes.js';
import lostFoundRoutes from './modules/lost-found/lostFound.routes.js';
import grievanceRoutes from './modules/grievances/grievances.routes.js';

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000' }));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'OK', message: 'Campus Hub API running' }));
app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/lost-found', lostFoundRoutes);
app.use('/api/grievances', grievanceRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});