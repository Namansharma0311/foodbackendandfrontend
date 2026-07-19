/* ===========================================================
   store.js — plain JSON-file database.
   No native bindings, no compiled dependencies, 100% free/open
   (fs + JSON only). Good enough for a training-project backend.
=========================================================== */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DATA_FILE = path.join(__dirname, 'data', 'db.json');

function defaultData() {
  return {
    nextId: { users: 1, restaurants: 1, menu_items: 1, orders: 1, order_items: 1 },
    users: [],
    restaurants: [],
    menu_items: [],
    orders: [],
    order_items: [],
  };
}

function load() {
  if (!fs.existsSync(DATA_FILE)) {
    const fresh = defaultData();
    seed(fresh);
    persist(fresh);
    return fresh;
  }
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  try {
    return JSON.parse(raw);
  } catch {
    const fresh = defaultData();
    seed(fresh);
    persist(fresh);
    return fresh;
  }
}

function persist(data) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function nextId(data, table) {
  const id = data.nextId[table]++;
  return id;
}

function seed(data) {
  const restaurants = [
    { name: 'Tandoor & Table', cuisine: 'North Indian', rating: 4.6, delivery_time: '28-35 min', image_query: 'indian tandoori food', tag: 'Trending' },
    { name: 'Wok This Way', cuisine: 'Chinese', rating: 4.4, delivery_time: '25-30 min', image_query: 'chinese noodles wok', tag: null },
    { name: 'Basilico', cuisine: 'Italian', rating: 4.7, delivery_time: '30-40 min', image_query: 'italian pasta pizza', tag: 'New' },
    { name: 'Curry Leaf Co.', cuisine: 'South Indian', rating: 4.5, delivery_time: '20-28 min', image_query: 'south indian dosa', tag: null },
    { name: 'The Burger Bench', cuisine: 'American', rating: 4.3, delivery_time: '22-30 min', image_query: 'gourmet burger fries', tag: 'Trending' },
    { name: 'Sushi Spoke', cuisine: 'Japanese', rating: 4.8, delivery_time: '35-45 min', image_query: 'sushi platter', tag: null },
  ];

  const menus = {
    'Tandoor & Table': [
      ['Butter Chicken', 'Slow-simmered tomato gravy, char-grilled chicken', 320, 0],
      ['Paneer Tikka Masala', 'Smoky cottage cheese in spiced curry', 280, 1],
      ['Garlic Naan', 'Tandoor-baked flatbread', 60, 1],
      ['Dal Makhani', 'Black lentils slow cooked overnight', 220, 1],
    ],
    'Wok This Way': [
      ['Hakka Noodles', 'Wok-tossed veg noodles', 210, 1],
      ['Chilli Chicken', 'Indo-Chinese street style', 260, 0],
      ['Veg Manchurian', 'Crispy tossed dumplings in sauce', 230, 1],
    ],
    'Basilico': [
      ['Margherita Pizza', 'San Marzano tomato, fior di latte, basil', 350, 1],
      ['Spaghetti Aglio e Olio', 'Garlic, chilli flakes, olive oil', 300, 1],
      ['Chicken Alfredo', 'Creamy parmesan sauce, grilled chicken', 380, 0],
    ],
    'Curry Leaf Co.': [
      ['Masala Dosa', 'Crisp rice crepe, spiced potato filling', 140, 1],
      ['Idli Sambar', 'Steamed rice cakes with lentil stew', 100, 1],
      ['Filter Coffee', 'South Indian style decoction coffee', 60, 1],
    ],
    'The Burger Bench': [
      ['Classic Cheeseburger', 'Beef patty, cheddar, house sauce', 260, 0],
      ['Crispy Chicken Burger', 'Buttermilk fried chicken thigh', 280, 0],
      ['Loaded Fries', 'Cheese sauce, jalapeños, spring onion', 180, 1],
    ],
    'Sushi Spoke': [
      ['California Roll', 'Crab, avocado, cucumber', 340, 0],
      ['Salmon Nigiri (6pc)', 'Fresh salmon over seasoned rice', 420, 0],
      ['Veg Tempura Roll', 'Crisp vegetable tempura, spicy mayo', 300, 1],
    ],
  };

  for (const r of restaurants) {
    const id = nextId(data, 'restaurants');
    data.restaurants.push({ id, ...r });
    for (const [name, description, price, veg] of menus[r.name]) {
      const mid = nextId(data, 'menu_items');
      data.menu_items.push({ id: mid, restaurant_id: id, name, description, price, veg });
    }
  }

  console.log('Seeded database with restaurants and menu items.');
}

// In-memory cache, synced to disk on every write (fine for this scale).
let data = load();

const store = {
  // ---------- restaurants ----------
  listRestaurants({ cuisine, q } = {}) {
    return data.restaurants.filter((r) => {
      if (cuisine && r.cuisine !== cuisine) return false;
      if (q && !r.name.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  },
  getRestaurant(id) {
    return data.restaurants.find((r) => r.id === Number(id)) || null;
  },
  getMenu(restaurantId) {
    return data.menu_items.filter((m) => m.restaurant_id === Number(restaurantId));
  },
  getMenuItem(id) {
    return data.menu_items.find((m) => m.id === Number(id)) || null;
  },

  // ---------- users ----------
  findUserByEmail(email) {
    return data.users.find((u) => u.email === email) || null;
  },
  createUser({ name, email, password }) {
    const id = nextId(data, 'users');
    const user = {
      id,
      name,
      email,
      password_hash: bcrypt.hashSync(password, 10),
      created_at: new Date().toISOString(),
    };
    data.users.push(user);
    persist(data);
    return user;
  },
  verifyPassword(user, password) {
    return bcrypt.compareSync(password, user.password_hash);
  },

  // ---------- orders ----------
  createOrder({ userId, restaurantId, items }) {
    const orderId = nextId(data, 'orders');
    let total = 0;
    const orderItems = items.map((item) => {
      total += item.price * item.quantity;
      return {
        id: nextId(data, 'order_items'),
        order_id: orderId,
        menu_item_id: item.menu_item_id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
      };
    });
    const order = {
      id: orderId,
      user_id: userId,
      restaurant_id: restaurantId,
      status: 'placed',
      total,
      created_at: new Date().toISOString(),
    };
    data.orders.push(order);
    data.order_items.push(...orderItems);
    persist(data);
    return { order, items: orderItems };
  },
  listOrdersForUser(userId) {
    return data.orders
      .filter((o) => o.user_id === Number(userId))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map((order) => ({
        ...order,
        items: data.order_items.filter((i) => i.order_id === order.id),
      }));
  },
  getOrder(id, userId) {
    const order = data.orders.find((o) => o.id === Number(id) && o.user_id === Number(userId));
    if (!order) return null;
    return { order, items: data.order_items.filter((i) => i.order_id === order.id) };
  },
};

module.exports = store;
