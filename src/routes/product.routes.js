const express = require('express');
const Product = require('../models/Product');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();

const escapeRegex = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 },
  rating: { rating: -1, numReviews: -1, createdAt: -1 },
  discount: { discount: -1, createdAt: -1 }
};

const normalizePayload = (body = {}) => {
  const price = Number(body.price ?? body.productPrice ?? 0);
  const discount = Number(body.discount ?? body.productDiscount ?? 0);
  const category = body.category || body.productCategory || body.productNewCategory;
  const images = body.images || body.carousel || body.productCarousel || [];
  const sizes = body.sizes || body.productSizes || [];
  const name = body.name || body.title || body.productName;
  const image = body.image || body.mainImg || body.productMainImg || '';
  const originalPrice = Number(body.originalPrice || (discount > 0 ? price / (1 - discount / 100) : price));

  return {
    name: typeof name === 'string' ? name.trim() : name,
    description: body.description ?? body.productDescription ?? '',
    category: typeof category === 'string' ? category.trim() : category,
    brand: typeof body.brand === 'string' ? body.brand.trim() : '',
    gender: body.gender || body.productGender || 'Unisex',
    price,
    originalPrice,
    discount: Math.max(0, Math.min(100, discount)),
    image,
    images: Array.isArray(images) ? images.filter(Boolean) : [],
    sizes: Array.isArray(sizes) ? sizes.map(String) : [],
    colors: Array.isArray(body.colors) ? body.colors.map(String) : [],
    stock: Number(body.stock ?? 0),
    rating: Number(body.rating ?? 0),
    numReviews: Number(body.numReviews ?? 0),
    active: body.active !== false
  };
};

router.get('/', async (req, res, next) => {
  try {
    const { category, search, brand, minPrice, maxPrice, active, sort = 'newest' } = req.query;
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(48, Math.max(1, Number.parseInt(req.query.limit, 10) || 24));
    if (!SORTS[sort]) return res.status(400).json({ message: 'Unsupported product sort option' });

    const filter = {};
    if (active !== 'false') filter.active = true;
    if (category) filter.category = new RegExp(`^${escapeRegex(category)}$`, 'i');
    if (brand) filter.brand = new RegExp(`^${escapeRegex(brand)}$`, 'i');
    if (search) {
      const safeSearch = escapeRegex(String(search).trim().slice(0, 100));
      if (safeSearch) filter.$or = [
        { name: new RegExp(safeSearch, 'i') },
        { description: new RegExp(safeSearch, 'i') },
        { brand: new RegExp(safeSearch, 'i') }
      ];
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      const minimum = minPrice === undefined ? 0 : Number(minPrice);
      const maximum = maxPrice === undefined ? Number.MAX_SAFE_INTEGER : Number(maxPrice);
      if (!Number.isFinite(minimum) || !Number.isFinite(maximum) || minimum < 0 || maximum < minimum) {
        return res.status(400).json({ message: 'Invalid price range' });
      }
      filter.price = { $gte: minimum, $lte: maximum };
    }

    const total = await Product.countDocuments(filter);
    let query = Product.find(filter).sort(SORTS[sort]);
    if (hasPagination) query = query.skip((page - 1) * limit).limit(limit);
    const products = await query.lean();
    res.json({
      products,
      ...(hasPagination ? { pagination: { page, limit, total, pages: Math.ceil(total / limit), hasNextPage: page * limit < total, hasPreviousPage: page > 1 } } : {})
    });
  } catch (error) { next(error); }
});

router.get('/categories', async (_req, res, next) => {
  try { res.json({ categories: await Product.distinct('category', { active: true }) }); } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, active: true });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ product });
  } catch (error) { next(error); }
});

router.post('/', protect, adminOnly, async (req, res, next) => {
  try {
    const payload = normalizePayload(req.body);
    if (!payload.name || !payload.category || !Number.isFinite(payload.price) || payload.price < 0) {
      return res.status(400).json({ message: 'Name, category and a valid price are required' });
    }
    if (!Number.isFinite(payload.stock) || payload.stock < 0 || !Number.isInteger(payload.stock)) {
      return res.status(400).json({ message: 'Stock must be a non-negative whole number' });
    }
    res.status(201).json({ product: await Product.create(payload) });
  } catch (error) { next(error); }
});

router.put('/:id', protect, adminOnly, async (req, res, next) => {
  try {
    const payload = normalizePayload(req.body);
    if (!payload.name || !payload.category || !Number.isFinite(payload.price) || payload.price < 0 ||
        !Number.isInteger(payload.stock) || payload.stock < 0) {
      return res.status(400).json({ message: 'Enter valid product details, price and stock' });
    }
    const product = await Product.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ product });
  } catch (error) { next(error); }
});

router.delete('/:id', protect, adminOnly, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Product deleted' });
  } catch (error) { next(error); }
});

module.exports = router;
