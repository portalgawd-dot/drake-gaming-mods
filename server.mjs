import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'drakeadmin2025';
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || 'teamdrakekingdom@gmail.com';
const WHATSAPP_NUMBER = process.env.WHATSAPP_NUMBER || '919122995312';
const TELEGRAM_USERNAME = process.env.TELEGRAM_USERNAME || 'shubhadii';

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const keyBuf = Buffer.from(key, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(keyBuf, derived);
}

function loadDb() {
  if (!fs.existsSync(DB_PATH)) {
    const initial = {
      users: [
        {
          id: 'usr_admin',
          username: ADMIN_USERNAME,
          email: SUPPORT_EMAIL,
          passwordHash: hashPassword(ADMIN_PASSWORD),
          role: 'admin',
          provider: 'system',
          createdAt: new Date().toISOString()
        }
      ],
      orders: [],
      notifications: [],
      categories: getDefaultCategories()
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  if (!Array.isArray(db.categories)) {
    db.categories = [
      {
        id: 'services',
        eyebrow: '01 — AVAILABLE SERVICES',
        title: 'Featured',
        outlineWord: 'services.',
        note: 'Choose a listed service to add it to your cart.',
        items: Array.isArray(db.services) ? db.services : DEFAULT_SERVICES
      },
      {
        id: 'diamonds',
        eyebrow: '02 — DIAMOND TOP-UP',
        title: 'Featured',
        outlineWord: 'diamonds.',
        note: 'Minimum 5,000 diamonds pack. Instant UID delivery.',
        items: Array.isArray(db.diamonds) ? db.diamonds : DEFAULT_DIAMONDS
      }
    ];
    saveDb(db);
  }
  if (!Array.isArray(db.notifications)) {
    db.notifications = [];
  }
  return db;
}

function saveDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

const sessions = new Map();
const otpStore = new Map();

const DEFAULT_SERVICES = [
  {
    id: 'ff-headshot-1m',
    code: 'SERVICE / 01',
    name: 'FF Headshot Panel',
    description: 'Listed gaming service. Contact support for eligibility and service details.',
    price: 719,
    duration: '1 Month'
  },
  {
    id: 'ff-headshot-4m',
    code: 'SERVICE / 02',
    name: 'FF Headshot Panel',
    description: 'Listed gaming service. Contact support for eligibility and service details.',
    price: 1599,
    duration: '4 Months'
  },
  {
    id: 'ff-headshot-1y',
    code: 'SERVICE / 03',
    name: 'FF Headshot Panel',
    description: 'Listed gaming service. Contact support for eligibility and service details.',
    price: 4100,
    duration: '1 Year'
  },
  {
    id: 'ff-antiban-1m',
    code: 'SERVICE / 04',
    name: 'FF Account Protection',
    description: 'Account-safety support only; anti-ban ID protection for your Free Fire account.',
    price: 349,
    duration: '1 Month'
  },
  {
    id: 'ff-antiban-1y',
    code: 'SERVICE / 05',
    name: 'FF Account Protection',
    description: 'Account-safety support only; anti-ban ID protection for your Free Fire account.',
    price: 1249,
    duration: '1 Year'
  },
  {
    id: 'ff-antiban-life',
    code: 'SERVICE / 06',
    name: 'FF Account Protection',
    description: 'Account-safety support only; lifetime anti-ban ID protection coverage.',
    price: 3999,
    duration: 'Lifetime'
  }
];

const DEFAULT_DIAMONDS = [
  {
    id: 'ff-dia-5k',
    code: 'DIAMONDS / 01',
    name: '5,000 FF Diamonds',
    description: 'Minimum diamond package. Fast top-up via UID after order confirmation.',
    price: 1900,
    duration: '5K Pack'
  },
  {
    id: 'ff-dia-7k',
    code: 'DIAMONDS / 02',
    name: '7,000 FF Diamonds',
    description: 'Standard diamond package. Fast top-up via UID after order confirmation.',
    price: 2100,
    duration: '7K Pack'
  },
  {
    id: 'ff-dia-8k',
    code: 'DIAMONDS / 03',
    name: '8,000 FF Diamonds',
    description: 'Popular diamond package. Fast top-up via UID after order confirmation.',
    price: 2300,
    duration: '8K Pack'
  },
  {
    id: 'ff-dia-10k',
    code: 'DIAMONDS / 04',
    name: '10,000 FF Diamonds',
    description: 'Max value diamond package. Fast top-up via UID after order confirmation.',
    price: 2500,
    duration: '10K Pack'
  }
];

function getDefaultCategories() {
  return [
    {
      id: 'services',
      eyebrow: '01 — AVAILABLE SERVICES',
      title: 'Featured',
      outlineWord: 'services.',
      note: 'Choose a listed service to add it to your cart.',
      items: DEFAULT_SERVICES
    },
    {
      id: 'diamonds',
      eyebrow: '02 — DIAMOND TOP-UP',
      title: 'Featured',
      outlineWord: 'diamonds.',
      note: 'Minimum 5,000 diamonds pack. Instant UID delivery.',
      items: DEFAULT_DIAMONDS
    }
  ];
}

const CONFIG = {
  brandName: 'DRAKE',
  brandSub: 'GAMING MODS',
  supportEmail: SUPPORT_EMAIL,
  whatsappNumber: WHATSAPP_NUMBER,
  telegramUsername: TELEGRAM_USERNAME
};

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token || !sessions.has(token)) {
    return res.status(401).json({ error: 'Please sign in first.' });
  }
  req.user = sessions.get(token);
  req.token = token;
  next();
}

app.get('/api/catalog', (_req, res) => {
  const db = loadDb();
  res.json({
    categories: db.categories,
    config: CONFIG
  });
});

app.post('/api/auth/request-otp', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email address is required.' });
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  otpStore.set(email, {
    otp,
    expiresAt: Date.now() + 10 * 60 * 1000,
    verified: false
  });

  console.log(`[OTP] Email: ${email} | Code: ${otp}`);
  res.json({
    ok: true,
    message: 'OTP generated. Check server console (or use the code shown below in local mode).',
    devOtp: otp
  });
});

app.post('/api/auth/verify-otp', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const otp = String(req.body?.otp || '').trim();
  const record = otpStore.get(email);

  if (!record || record.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'OTP expired or not requested.' });
  }
  if (record.otp !== otp) {
    return res.status(400).json({ error: 'Invalid OTP code.' });
  }

  record.verified = true;
  res.json({ ok: true });
});

app.post('/api/auth/google', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid Google email is required.' });
  }

  const db = loadDb();
  const existing = db.users.find((u) => u.email === email);
  if (existing) {
    const token = crypto.randomBytes(32).toString('hex');
    const safeUser = {
      id: existing.id,
      username: existing.username,
      email: existing.email,
      role: existing.role
    };
    sessions.set(token, safeUser);
    return res.json({ ok: true, needsSetup: false, token, user: safeUser });
  }

  res.json({ ok: true, needsSetup: true, email });
});

app.post('/api/auth/register', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const provider = req.body?.provider === 'google' ? 'google' : 'email';

  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email is required.' });
  }
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return res.status(400).json({
      error: 'Username must be 3-20 characters (letters, numbers, underscore). It cannot be changed later.'
    });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  if (provider === 'email') {
    const record = otpStore.get(email);
    if (!record || !record.verified) {
      return res.status(400).json({ error: 'Please verify your email OTP first.' });
    }
  }

  const db = loadDb();
  if (db.users.some((u) => u.username === username)) {
    return res.status(409).json({ error: 'Username is already taken.' });
  }
  if (db.users.some((u) => u.email === email)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const newUser = {
    id: `usr_${crypto.randomBytes(6).toString('hex')}`,
    username,
    email,
    passwordHash: hashPassword(password),
    role: 'customer',
    provider,
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  saveDb(db);
  otpStore.delete(email);

  const token = crypto.randomBytes(32).toString('hex');
  const safeUser = {
    id: newUser.id,
    username: newUser.username,
    email: newUser.email,
    role: newUser.role
  };
  sessions.set(token, safeUser);

  res.status(201).json({ ok: true, token, user: safeUser });
});

app.post('/api/auth/login', (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  const db = loadDb();
  const user = db.users.find((u) => u.username === username);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  const safeUser = {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role
  };
  sessions.set(token, safeUser);

  res.json({ ok: true, token, user: safeUser });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  sessions.delete(req.token);
  res.json({ ok: true });
});

app.post('/api/activity', requireAuth, (req, res) => {
  const action = String(req.body?.action || '').trim();
  const itemName = String(req.body?.itemName || '').trim();
  if (!action || !itemName) return res.status(400).json({ error: 'Invalid activity' });

  const db = loadDb();
  db.notifications.unshift({
    id: `act-${crypto.randomBytes(3).toString('hex')}`,
    type: action,
    username: req.user.username,
    message:
      action === 'add_to_cart'
        ? `@${req.user.username} added "${itemName}" to cart`
        : `@${req.user.username} removed "${itemName}" from cart`,
    createdAt: new Date().toISOString()
  });
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/orders/my', requireAuth, (req, res) => {
  const db = loadDb();
  const myOrders = db.orders.filter((o) => o.username === req.user.username);
  res.json({ orders: myOrders });
});

app.post('/api/orders', requireAuth, (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const channel = req.body?.channel === 'telegram' ? 'telegram' : 'whatsapp';

  if (items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }

  const total = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1), 0);
  const order = {
    orderId: `DRK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    username: req.user.username,
    email: req.user.email,
    channel,
    status: 'pending',
    items: items.map((i) => ({
      id: i.id,
      name: i.name,
      duration: i.duration,
      price: Number(i.price),
      qty: Number(i.qty || 1)
    })),
    total,
    createdAt: new Date().toISOString()
  };

  const db = loadDb();
  db.orders.unshift(order);
  db.notifications.unshift({
    id: `act-${crypto.randomBytes(3).toString('hex')}`,
    type: 'order_placed',
    username: req.user.username,
    orderId: order.orderId,
    message: `@${req.user.username} placed order ${order.orderId} (₹${total}) via ${channel.toUpperCase()}`,
    createdAt: order.createdAt
  });
  saveDb(db);

  res.status(201).json({ ok: true, order });
});

app.put('/api/admin/orders/:orderId/confirm', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  const db = loadDb();
  const order = db.orders.find((o) => o.orderId === req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  order.status = 'confirmed';
  order.confirmedAt = new Date().toISOString();
  db.notifications.unshift({
    id: `act-${crypto.randomBytes(3).toString('hex')}`,
    type: 'order_confirmed',
    username: order.username,
    orderId: order.orderId,
    message: `Admin confirmed order ${order.orderId} for @${order.username}`,
    createdAt: order.confirmedAt
  });
  saveDb(db);
  res.json({ ok: true, order });
});

app.put('/api/orders/:orderId/cancel', requireAuth, (req, res) => {
  const db = loadDb();
  const order = db.orders.find((o) => o.orderId === req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  if (req.user.role !== 'admin' && order.username !== req.user.username) {
    return res.status(403).json({ error: 'Not allowed.' });
  }
  if (order.status === 'confirmed' && req.user.role !== 'admin') {
    return res.status(400).json({ error: 'Confirmed orders cannot be cancelled by customer.' });
  }

  order.status = 'cancelled';
  order.cancelledAt = new Date().toISOString();
  db.notifications.unshift({
    id: `act-${crypto.randomBytes(3).toString('hex')}`,
    type: 'order_cancelled',
    username: order.username,
    orderId: order.orderId,
    message: `${req.user.role === 'admin' ? 'Admin' : '@' + req.user.username} cancelled order ${order.orderId}`,
    createdAt: order.cancelledAt
  });
  saveDb(db);
  res.json({ ok: true, order });
});

app.get('/api/admin/overview', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  const db = loadDb();
  const users = db.users.map(({ passwordHash, ...rest }) => rest);
  res.json({
    users,
    orders: db.orders,
    notifications: db.notifications,
    categories: db.categories
  });
});

app.post('/api/admin/categories', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  const title = String(req.body?.title || 'Featured').trim();
  const outlineWord = String(req.body?.outlineWord || '').trim();
  const note = String(req.body?.note || 'Choose an item to add to your cart.').trim();
  if (!outlineWord) {
    return res.status(400).json({ error: 'List name (e.g. bots.) is required.' });
  }

  const db = loadDb();
  const num = String(db.categories.length + 1).padStart(2, '0');
  const id = outlineWord.toLowerCase().replace(/[^a-z0-9]+/g, '') + '-' + crypto.randomBytes(2).toString('hex');
  const cat = {
    id,
    eyebrow: `${num} — ${outlineWord.replace(/\.$/, '').toUpperCase()}`,
    title,
    outlineWord,
    note,
    items: []
  };
  db.categories.push(cat);
  saveDb(db);
  res.status(201).json({ ok: true, category: cat });
});

app.delete('/api/admin/categories/:id', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  const db = loadDb();
  db.categories = db.categories.filter((c) => c.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/admin/catalog', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  const categoryId = String(req.body?.category || 'services').trim();
  const name = String(req.body?.name || '').trim();
  const duration = String(req.body?.duration || '').trim();
  const description = String(req.body?.description || 'Listed gaming service.').trim();
  const price = Number(req.body?.price || 0);

  if (!name || !duration || price <= 0) {
    return res.status(400).json({ error: 'Name, duration, and valid price are required.' });
  }

  const db = loadDb();
  const cat = db.categories.find((c) => c.id === categoryId);
  if (!cat) return res.status(404).json({ error: 'Category not found.' });

  const nextNum = String(cat.items.length + 1).padStart(2, '0');
  const item = {
    id: `itm-${crypto.randomBytes(3).toString('hex')}`,
    code: `${cat.outlineWord.replace(/\.$/, '').toUpperCase()} / ${nextNum}`,
    name,
    description,
    price,
    duration
  };
  cat.items.push(item);
  saveDb(db);
  res.status(201).json({ ok: true, item });
});

app.put('/api/admin/catalog/:category/:id', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  const db = loadDb();
  const cat = db.categories.find((c) => c.id === req.params.category);
  if (!cat) return res.status(404).json({ error: 'Category not found.' });
  const item = cat.items.find((i) => i.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found.' });

  if (req.body?.price !== undefined) item.price = Number(req.body.price);
  if (req.body?.name) item.name = String(req.body.name).trim();
  if (req.body?.duration) item.duration = String(req.body.duration).trim();
  if (req.body?.description) item.description = String(req.body.description).trim();

  saveDb(db);
  res.json({ ok: true, item });
});

app.delete('/api/admin/catalog/:category/:id', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  const db = loadDb();
  const cat = db.categories.find((c) => c.id === req.params.category);
  if (!cat) return res.status(404).json({ error: 'Category not found.' });
  cat.items = cat.items.filter((i) => i.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`DRAKE GAMING MODS running at http://localhost:${PORT}`);
  console.log(`Admin login -> username: ${ADMIN_USERNAME} | password: ${ADMIN_PASSWORD}`);
});
