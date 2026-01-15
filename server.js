'use strict';

const express = require('express');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const Database = require('better-sqlite3');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));


/* ============================
   Environment
============================ */
const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || './notes.db';

/* ============================
   Security & Middleware
============================ */
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use(
  rateLimit({
    windowMs: 60 * 1000,
    max: 120, // reasonable for autosave
  })
);

/* ============================
   Database
============================ */
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.prepare(`
  CREATE TABLE IF NOT EXISTS notes (
    code TEXT PRIMARY KEY,
    content TEXT NOT NULL DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`).run();

/* ============================
   Helpers
============================ */
function isValidCode(code) {
  return /^[a-zA-Z0-9-_]{3,50}$/.test(code);
}

function generateCode() {
  return Math.random().toString(36).substring(2, 10);
}

/* ============================
   API Routes
============================ */

/**
 * Create or get note
 */
app.get('/api/note/:code', (req, res) => {
  const { code } = req.params;

  if (!isValidCode(code)) {
    return res.status(400).json({ error: 'Invalid code' });
  }

  let note = db
    .prepare('SELECT code, content FROM notes WHERE code = ?')
    .get(code);

  if (!note) {
    db.prepare('INSERT INTO notes (code, content) VALUES (?, ?)').run(code, '');
    note = { code, content: '' };
  }

  res.json(note);
});

/**
 * Autosave note
 */
app.put('/api/note/:code', (req, res) => {
  const { code } = req.params;
  const { content } = req.body;

  if (!isValidCode(code)) {
    return res.status(400).json({ error: 'Invalid code' });
  }

  if (typeof content !== 'string') {
    return res.status(400).json({ error: 'Invalid content' });
  }

  db.prepare(`
    INSERT INTO notes (code, content)
    VALUES (?, ?)
    ON CONFLICT(code) DO UPDATE SET
      content = excluded.content,
      updated_at = CURRENT_TIMESTAMP
  `).run(code, content);

  res.json({ success: true });
});

/**
 * Generate new code
 */
app.get('/api/new', (req, res) => {
  let code;
  do {
    code = generateCode();
  } while (
    db.prepare('SELECT 1 FROM notes WHERE code = ?').get(code)
  );

  res.json({ code });
});

/* ============================
   Health Check (Render friendly)
============================ */
app.get('/health', (_, res) => {
  res.send('OK');
});

/**
 * Delete a note
 */
app.delete('/api/note/:code', (req, res) => {
  const { code } = req.params;

  if (!isValidCode(code)) {
    return res.status(400).json({ error: 'Invalid code' });
  }

  const result = db
    .prepare('DELETE FROM notes WHERE code = ?')
    .run(code);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Note not found' });
  }

  res.json({ success: true });
});


/* ===== SPA fallback (MUST be last) ===== */
app.get(/.*/, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});


/* ============================
   Start Server
============================ */
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
