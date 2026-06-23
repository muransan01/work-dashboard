// server.js
require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { pingDatabase } = require('./db');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const projectRoutes = require('./projectRoutes');
const employeeRoutes = require('./employeeRoutes');

const app = express();
app.set('trust proxy', 1); // penting kalau nanti di-deploy di belakang reverse proxy (nginx/cPanel)

// ---------- Keamanan dasar ----------
app.use(helmet({
  // CDN Tailwind/Chart.js/SheetJS dipakai langsung dari <script src> di index.html,
  // jadi CSP default helmet (yang strict) perlu dilonggarkan secukupnya untuk itu saja.
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.tailwindcss.com', 'https://cdn.jsdelivr.net'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
    },
  },
}));

// Rate limit umum untuk seluruh /api (selain /api/auth/login yang punya limiter lebih ketat sendiri).
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));

app.use(express.json({ limit: '2mb' }));

app.use(session({
  name: 'wd.sid',
  secret: process.env.SESSION_SECRET || 'change_me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: 8 * 60 * 60 * 1000, // 8 jam
  },
}));

// ---------- API ----------
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/employees', employeeRoutes);

app.get('/api/health', async (req, res) => {
  try {
    await pingDatabase();
    res.json({ ok: true, db: 'connected' });
  } catch (err) {
    res.status(500).json({ ok: false, db: 'error', message: err.message });
  }
});

// ---------- Frontend statis ----------
app.use(express.static(path.join(__dirname)));
app.get('/', (req, res) => res.redirect('/login.html'));

// ---------- Error handler terakhir ----------
// Selalu balas JSON (jangan bocorkan stack trace ke client), tapi tetap log lengkap di server.
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(err.status || 500).json({ message: err.message || 'Terjadi kesalahan pada server.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Work Dashboard server berjalan di http://localhost:${PORT}`);
});