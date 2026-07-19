const http = require('http');
const url = require('url');
const path = require('path');
const jwt = require('./jwt');
const store = require('./store');
const { sendJson, readJsonBody, applyCors, createRouter, serveStatic } = require('./http-helpers');

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'decodelabs-project4-dev-secret';
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

// ---------- Auth helper ----------
function authenticate(req) {
  const header = req.headers['authorization'];
  if (!header || !header.startsWith('Bearer ')) {
    return { error: 'Missing or invalid Authorization header' };
  }
  const token = header.split(' ')[1];
  try {
    return { user: jwt.verify(token, JWT_SECRET) };
  } catch {
    return { error: 'Invalid or expired token' };
  }
}

const router = createRouter();

// ---------- Health ----------
router.get('/api/health', async (req, res) => {
  sendJson(res, 200, { status: 'ok', service: 'DecodeLabs Eats API', time: new Date().toISOString() });
});

// ---------- Auth routes ----------
router.post('/api/auth/signup', async (req, res) => {
  const { name, email, password } = await readJsonBody(req);
  if (!name || !email || !password) {
    return sendJson(res, 400, { error: 'name, email and password are required' });
  }
  if (password.length < 6) {
    return sendJson(res, 400, { error: 'Password must be at least 6 characters' });
  }
  if (store.findUserByEmail(email)) {
    return sendJson(res, 409, { error: 'An account with this email already exists' });
  }
  const user = store.createUser({ name, email, password });
  const token = jwt.sign({ id: user.id, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
  sendJson(res, 201, { token, user: { id: user.id, name: user.name, email: user.email } });
});

router.post('/api/auth/login', async (req, res) => {
  const { email, password } = await readJsonBody(req);
  if (!email || !password) {
    return sendJson(res, 400, { error: 'email and password are required' });
  }
  const user = store.findUserByEmail(email);
  if (!user || !store.verifyPassword(user, password)) {
    return sendJson(res, 401, { error: 'Invalid email or password' });
  }
  const token = jwt.sign({ id: user.id, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
  sendJson(res, 200, { token, user: { id: user.id, name: user.name, email: user.email } });
});

router.get('/api/auth/me', async (req, res) => {
  const { user, error } = authenticate(req);
  if (error) return sendJson(res, 401, { error });
  sendJson(res, 200, { user });
});

// ---------- Restaurants ----------
router.get('/api/restaurants', async (req, res, params, query) => {
  const restaurants = store.listRestaurants({ cuisine: query.cuisine, q: query.q });
  sendJson(res, 200, { restaurants });
});

router.get('/api/restaurants/:id', async (req, res, params) => {
  const restaurant = store.getRestaurant(params.id);
  if (!restaurant) return sendJson(res, 404, { error: 'Restaurant not found' });
  const menu = store.getMenu(params.id);
  sendJson(res, 200, { restaurant, menu });
});

// ---------- Orders ----------
router.post('/api/orders', async (req, res) => {
  const { user, error } = authenticate(req);
  if (error) return sendJson(res, 401, { error });

  const { restaurant_id, items } = await readJsonBody(req);
  if (!restaurant_id || !Array.isArray(items) || items.length === 0) {
    return sendJson(res, 400, { error: 'restaurant_id and a non-empty items array are required' });
  }

  const validatedItems = [];
  for (const item of items) {
    const menuItem = store.getMenuItem(item.menu_item_id);
    if (!menuItem || menuItem.restaurant_id !== Number(restaurant_id)) {
      return sendJson(res, 400, { error: `Invalid menu_item_id: ${item.menu_item_id}` });
    }
    const quantity = Number(item.quantity) || 1;
    validatedItems.push({ menu_item_id: menuItem.id, name: menuItem.name, price: menuItem.price, quantity });
  }

  const { order, items: orderItems } = store.createOrder({
    userId: user.id,
    restaurantId: Number(restaurant_id),
    items: validatedItems,
  });

  sendJson(res, 201, { order, items: orderItems });
});

router.get('/api/orders', async (req, res) => {
  const { user, error } = authenticate(req);
  if (error) return sendJson(res, 401, { error });
  const orders = store.listOrdersForUser(user.id);
  sendJson(res, 200, { orders });
});

router.get('/api/orders/:id', async (req, res, params) => {
  const { user, error } = authenticate(req);
  if (error) return sendJson(res, 401, { error });
  const result = store.getOrder(params.id, user.id);
  if (!result) return sendJson(res, 404, { error: 'Order not found' });
  sendJson(res, 200, result);
});

// ---------- Server ----------
const server = http.createServer(async (req, res) => {
  applyCors(res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;

  const match = router.match(req.method, pathname);
  if (match) {
    try {
      await match.handler(req, res, match.params, parsed.query);
    } catch (err) {
      sendJson(res, 500, { error: err.message || 'Internal server error' });
    }
    return;
  }

  if (pathname.startsWith('/api')) {
    return sendJson(res, 404, { error: 'Not found' });
  }

  // Static frontend
  const served = await serveStatic(FRONTEND_DIR, pathname, res);
  if (!served) {
    await serveStatic(FRONTEND_DIR, '/index.html', res);
  }
});

server.listen(PORT, () => {
  console.log(`DecodeLabs Eats API running on http://localhost:${PORT}`);
});
