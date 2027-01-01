require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const mongoose = require('mongoose');

const authRoutes = require('./routes/auth.routes');
const productRoutes = require('./routes/product.routes');
const userRoutes = require('./routes/user.routes');
const cartRoutes = require('./routes/cart.routes');
const orderRoutes = require('./routes/order.routes');
const wishlistRoutes = require('./routes/wishlist.routes');

const app = express();
const PORT = process.env.PORT || 5000;
const configuredOrigins = (process.env.CLIENT_URL || '').split(',').map(v => v.trim()).filter(Boolean);
const allowedOrigins = new Set([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://shopez-jagadeesho11s-projects.vercel.app',
  'https://shopez-kappa-green.vercel.app',
  'https://shopez.vercel.app',
  ...configuredOrigins
]);

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    if (/^https:\/\/shopez(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) return callback(null, true);
    return callback(new Error('CORS origin not allowed'));
  },
  credentials: true
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('combined'));

app.get('/', (_req, res) => res.json({ name: 'ShopEZ API', version: '1.1.0', status: 'running' }));
app.get('/api/health', (_req, res) => res.json({
  ok: mongoose.connection.readyState === 1,
  service: 'shopezbe',
  version: '1.1.0',
  database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
}));

let dbPromise;
async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured');
  if (!dbPromise) {
    dbPromise = mongoose.connect(process.env.MONGODB_URI, {
      dbName: process.env.MONGODB_DB || 'shopez',
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 20000,
      maxPoolSize: 10,
      bufferCommands: false
    }).catch(error => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

app.use('/api', async (req, res, next) => {
  if (req.path === '/health') return next();
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    res.status(503).json({
      message: 'Database unavailable. Check MongoDB connection and Atlas network access.',
      code: 'DATABASE_UNAVAILABLE'
    });
  }
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/cart', cartRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/wishlist', wishlistRoutes);

app.use((req, res) => res.status(404).json({ message: 'Route not found', path: req.originalUrl }));
app.use((err, _req, res, _next) => {
  const status = Number(err.status) || (err.message === 'CORS origin not allowed' ? 403 : 500);
  if (status >= 500) console.error('API error:', err);
  res.status(status).json({ message: status >= 500 && process.env.NODE_ENV === 'production' ? 'Internal server error' : (err.message || 'Internal server error') });
});

async function start() {
  await connectDB();
  app.listen(PORT, () => console.log(`ShopEZ backend listening on port ${PORT}`));
}

if (require.main === module && !process.env.VERCEL) {
  start().catch(error => {
    console.error('Startup failed:', error.message);
    process.exit(1);
  });
}

module.exports = { app, connectDB };
