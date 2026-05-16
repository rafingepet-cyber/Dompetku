require('dotenv').config();
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const PORT = process.env.PORT || 1942;
const XENDIT_KEY = process.env.XENDIT_KEY || '';

console.log('========================================');
console.log('Dompetku by Rafi YQ - Starting...');
console.log('PORT:', PORT);
console.log('XENDIT_KEY:', XENDIT_KEY ? 'SET (hidden)' : 'NOT SET');
console.log('========================================');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    console.log('Created data directory');
}

const dbPath = path.join(DATA_DIR, 'dompetku.db');
console.log('Database path:', dbPath);

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Database open error:', err.message);
        process.exit(1);
    }
    console.log('Connected to SQLite database');
});

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT UNIQUE NOT NULL,
        balance INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.run(`CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        type TEXT CHECK(type IN ('income','expense')) NOT NULL,
        amount INTEGER NOT NULL,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.run(`CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        service TEXT NOT NULL,
        detail TEXT NOT NULL,
        status TEXT DEFAULT 'Pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_trans_session ON transactions(session_id)`);
    console.log('Tables initialized');
});

function getUID(req) {
    let uid = req.headers['x-user-id'];
    if (!uid) uid = 'user_' + Math.random().toString(36).substring(2, 15);
    return uid;
}

function ensureUser(uid, callback) {
    db.run('INSERT OR IGNORE INTO users (session_id, balance) VALUES (?, 0)', [uid], callback);
}

// API Routes
app.get('/api/balance', (req, res) => {
    const uid = getUID(req);
    ensureUser(uid, (err) => {
        if (err) return res.status(500).json({ success: false, message: err.message });
        db.get('SELECT balance FROM users WHERE session_id = ?', [uid], (err, row) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            res.json({ success: true, balance: row?.balance || 0 });
        });
    });
});

app.post('/api/deposit', (req, res) => {
    const uid = getUID(req);
    const amount = parseInt(req.body.amount) || 0;
    const desc = (req.body.description || 'Nabung').substring(0, 100);
    if (amount <= 0) return res.json({ success: false, message: 'Jumlah harus lebih dari 0' });

    db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        db.run('UPDATE users SET balance = balance + ? WHERE session_id = ?', [amount, uid], function(err) {
            if (err) { db.run('ROLLBACK'); return res.status(500).json({ success: false, message: err.message }); }
            db.run('INSERT INTO transactions (session_id, type, amount, description) VALUES (?, ?, ?, ?)',
                [uid, 'income', amount, desc], function(err) {
                    if (err) { db.run('ROLLBACK'); return res.status(500).json({ success: false, message: err.message }); }
                    db.run('COMMIT');
                    db.get('SELECT balance FROM users WHERE session_id = ?', [uid], (err, row) => {
                        res.json({ success: true, balance: row?.balance || 0, message: `Berhasil nabung Rp ${amount.toLocaleString('id-ID')}` });
                    });
                });
        });
    });
});

app.post('/api/withdraw', (req, res) => {
    const uid = getUID(req);
    const amount = parseInt(req.body.amount) || 0;
    const desc = (req.body.description || 'Tarik').substring(0, 100);
    if (amount <= 0) return res.json({ success: false, message: 'Jumlah harus lebih dari 0' });

    db.get('SELECT balance FROM users WHERE session_id = ?', [uid], (err, row) => {
        if (err) return res.status(500).json({ success: false, message: err.message });
        const current = row?.balance || 0;
        if (current < amount) return res.json({ success: false, message: 'Saldo tidak cukup!' });

        db.serialize(() => {
            db.run('BEGIN TRANSACTION');
            db.run('UPDATE users SET balance = balance - ? WHERE session_id = ?', [amount, uid], function(err) {
                if (err) { db.run('ROLLBACK'); return res.status(500).json({ success: false, message: err.message }); }
                db.run('INSERT INTO transactions (session_id, type, amount, description) VALUES (?, ?, ?, ?)',
                    [uid, 'expense', amount, desc], function(err) {
                        if (err) { db.run('ROLLBACK'); return res.status(500).json({ success: false, message: err.message }); }
                        db.run('COMMIT');
                        res.json({ success: true, balance: current - amount, message: `Berhasil tarik Rp ${amount.toLocaleString('id-ID')}` });
                    });
            });
        });
    });
});

app.get('/api/history', (req, res) => {
    const uid = getUID(req);
    ensureUser(uid, (err) => {
        if (err) return res.status(500).json({ success: false, message: err.message });
        db.all(`SELECT type, amount, description, datetime(created_at, 'localtime') as date FROM transactions WHERE session_id = ? ORDER BY created_at DESC LIMIT 50`,
            [uid], (err, rows) => {
                if (err) return res.status(500).json({ success: false, message: err.message });
                res.json({ success: true, transactions: rows || [] });
            });
    });
});

app.post('/api/order', (req, res) => {
    const name = (req.body.name || '').substring(0, 100);
    const phone = (req.body.phone || '').replace(/[^0-9]/g, '').substring(0, 15);
    const service = (req.body.service || '').substring(0, 255);
    const detail = (req.body.detail || '').substring(0, 2000);
    if (!name || !phone || !service || !detail) return res.json({ success: false, message: 'Semua field wajib diisi' });
    if (phone.length < 10) return res.json({ success: false, message: 'Nomor WA tidak valid' });

    db.run('INSERT INTO orders (name, phone, service, detail) VALUES (?, ?, ?, ?)',
        [name, phone, service, detail], function(err) {
            if (err) return res.status(500).json({ success: false, message: err.message });
            res.json({ success: true, message: 'Pesanan berhasil dikirim!' });
        });
});

app.post('/api/xendit_callback', (req, res) => {
    const log = `${new Date().toISOString()} ${JSON.stringify(req.body)}\n`;
    fs.appendFileSync(path.join(DATA_DIR, 'xendit_log.txt'), log);
    res.json({ status: 'received' });
});

app.get('/api/debug', (req, res) => {
    res.json({ xendit_set: !!XENDIT_KEY, xendit_length: XENDIT_KEY ? XENDIT_KEY.length : 0, port: PORT, db_exists: fs.existsSync(dbPath) });
});

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
});

// Fallback
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
    console.log('========================================');
    console.log('Server running on port', PORT);
    console.log('========================================');
});

process.on('SIGTERM', () => {
    console.log('SIGTERM received, closing database...');
    db.close(() => { console.log('Database closed'); process.exit(0); });
});

