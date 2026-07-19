/* ===========================================================
   app.js — DecodeLabs Eats frontend
   Vanilla JS SPA. Hash-based routing. State kept in memory
   + localStorage for cart/session persistence.
=========================================================== */

const state = {
  session: api.getSession(), // { token, user } | null
  restaurants: [],
  cuisineFilter: '',
  searchTerm: '',
  currentRestaurant: null, // { restaurant, menu }
  cart: loadCart(), // { restaurantId, restaurantName, items: { [menuItemId]: {..., qty} } }
  authMode: 'login', // 'login' | 'signup'
};

const appEl = document.getElementById('app');
const cartCountEl = document.getElementById('cart-count');
const authAreaEl = document.getElementById('auth-area');

// ---------- Cart persistence ----------
function loadCart() {
  try {
    const raw = localStorage.getItem('cart');
    return raw ? JSON.parse(raw) : { restaurantId: null, restaurantName: '', items: {} };
  } catch {
    return { restaurantId: null, restaurantName: '', items: {} };
  }
}
function saveCart() {
  try { localStorage.setItem('cart', JSON.stringify(state.cart)); } catch { /* ignore */ }
  renderCartCount();
}
function cartItemCount() {
  return Object.values(state.cart.items).reduce((sum, i) => sum + i.qty, 0);
}
function cartTotal() {
  return Object.values(state.cart.items).reduce((sum, i) => sum + i.qty * i.price, 0);
}
function renderCartCount() {
  cartCountEl.textContent = cartItemCount();
}

// ---------- Toasts ----------
function toast(message, type = 'info') {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'error' : ''}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

// ---------- Router ----------
function navigate(hash) {
  window.location.hash = hash;
}
window.addEventListener('hashchange', render);

function currentRoute() {
  const hash = window.location.hash || '#/home';
  const [, path, param] = hash.split('/');
  return { path: path || 'home', param };
}

// ---------- Auth area (topbar) ----------
function renderAuthArea() {
  authAreaEl.innerHTML = '';
  if (state.session) {
    const chip = document.createElement('div');
    chip.className = 'user-chip';
    chip.innerHTML = `<span>Hi, ${escapeHtml(state.session.user.name.split(' ')[0])}</span>`;
    const logoutBtn = document.createElement('button');
    logoutBtn.className = 'btn ghost small';
    logoutBtn.textContent = 'Log out';
    logoutBtn.onclick = () => {
      api.clearSession();
      state.session = null;
      renderAuthArea();
      toast('Logged out');
      navigate('#/home');
    };
    chip.appendChild(logoutBtn);
    authAreaEl.appendChild(chip);
  } else {
    const loginBtn = document.createElement('button');
    loginBtn.className = 'btn primary small';
    loginBtn.textContent = 'Log in';
    loginBtn.onclick = () => navigate('#/auth');
    authAreaEl.appendChild(loginBtn);
  }
}

document.getElementById('nav-cart').addEventListener('click', () => openCartDrawer());
document.getElementById('nav-orders').addEventListener('click', () => {
  if (!state.session) {
    toast('Log in to see your orders', 'error');
    navigate('#/auth');
    return;
  }
  navigate('#/orders');
});

// ---------- Utility ----------
function escapeHtml(str = '') {
  return str.replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
function formatPrice(n) {
  return `₹${Number(n).toFixed(0)}`;
}

// ---------- Views ----------

async function renderHome() {
  appEl.innerHTML = `
    <section class="hero">
      <div>
        <span class="hero-eyebrow">DECODELABS · PROJECT 4</span>
        <h1>Cravings, <span class="accent">served</span><br/>through an API.</h1>
        <p>Real restaurants, real menus, one REST backend. Search, order, and track it all &mdash; every click here is a network round trip.</p>
        <form class="hero-search" id="search-form">
          <input type="text" id="search-input" placeholder="Search restaurants (try 'Wok')" value="${escapeHtml(state.searchTerm)}" />
          <button class="btn primary" type="submit">Search</button>
        </form>
      </div>
      <div class="hero-plate">
        <div class="hero-plate-label"><strong>20+</strong>dishes plated<br/>and ready to fetch()</div>
      </div>
    </section>

    <div class="section-head">
      <h2>Order now</h2>
      <div class="cuisine-filters" id="cuisine-filters"></div>
    </div>

    <div id="rest-grid" class="rest-grid">
      <div class="loading-row">Fetching restaurants…</div>
    </div>
  `;

  document.getElementById('search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    state.searchTerm = document.getElementById('search-input').value.trim();
    loadRestaurants();
  });

  const cuisines = ['North Indian', 'Chinese', 'Italian', 'South Indian', 'American', 'Japanese'];
  const filtersEl = document.getElementById('cuisine-filters');
  filtersEl.innerHTML = `<button class="chip ${!state.cuisineFilter ? 'active' : ''}" data-c="">All</button>` +
    cuisines.map((c) => `<button class="chip ${state.cuisineFilter === c ? 'active' : ''}" data-c="${c}">${c}</button>`).join('');
  filtersEl.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cuisineFilter = btn.dataset.c;
      loadRestaurants();
    });
  });

  await loadRestaurants();
}

async function loadRestaurants() {
  const grid = document.getElementById('rest-grid');
  const filtersEl = document.getElementById('cuisine-filters');
  if (filtersEl) {
    filtersEl.querySelectorAll('.chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.c === state.cuisineFilter);
    });
  }
  grid.innerHTML = `<div class="loading-row">Fetching restaurants…</div>`;
  try {
    const params = {};
    if (state.cuisineFilter) params.cuisine = state.cuisineFilter;
    if (state.searchTerm) params.q = state.searchTerm;
    const { restaurants } = await api.getRestaurants(params);
    state.restaurants = restaurants;
    if (restaurants.length === 0) {
      grid.innerHTML = `<div class="empty-state"><h3>No restaurants found</h3><p>Try a different search or filter.</p></div>`;
      return;
    }
    grid.innerHTML = restaurants.map(restaurantCardHtml).join('');
    grid.querySelectorAll('.rest-card').forEach((card) => {
      card.addEventListener('click', () => navigate(`#/restaurant/${card.dataset.id}`));
    });
  } catch (err) {
    grid.innerHTML = `<div class="empty-state"><h3>Couldn't load restaurants</h3><p>${escapeHtml(err.message)}</p></div>`;
    toast(err.message, 'error');
  }
}

function restaurantCardHtml(r) {
  return `
    <article class="rest-card" data-id="${r.id}">
      <div class="rest-thumb">${r.tag ? `<span class="rest-tag">${escapeHtml(r.tag)}</span>` : ''}</div>
      <div class="rest-body">
        <h3>${escapeHtml(r.name)}</h3>
        <div class="detail-meta">${escapeHtml(r.cuisine)}</div>
        <div class="rest-meta">
          <span class="rest-rating">★ ${r.rating}</span>
          <span>${escapeHtml(r.delivery_time)}</span>
        </div>
      </div>
    </article>
  `;
}

async function renderRestaurant(id) {
  appEl.innerHTML = `
    <a class="back-link" href="#/home">&larr; Back to all restaurants</a>
    <div class="loading-row">Loading menu…</div>
  `;
  try {
    const data = await api.getRestaurant(id);
    state.currentRestaurant = data;
    const { restaurant, menu } = data;

    // If cart belongs to a different restaurant, keep it but warn on add.
    appEl.innerHTML = `
      <a class="back-link" href="#/home">&larr; Back to all restaurants</a>
      <div class="detail-head">
        <div>
          <h1>${escapeHtml(restaurant.name)}</h1>
          <div class="detail-meta">${escapeHtml(restaurant.cuisine)} · ★ ${restaurant.rating} · ${escapeHtml(restaurant.delivery_time)}</div>
        </div>
        <button class="btn primary" id="view-cart-btn">View cart (${cartItemCount()})</button>
      </div>
      <div class="menu-list" id="menu-list"></div>
    `;

    document.getElementById('view-cart-btn').addEventListener('click', openCartDrawer);

    const listEl = document.getElementById('menu-list');
    listEl.innerHTML = menu.map((item, idx) => menuRowHtml(item, idx, restaurant)).join('');

    menu.forEach((item) => {
      const inc = listEl.querySelector(`.qty-inc[data-id="${item.id}"]`);
      const dec = listEl.querySelector(`.qty-dec[data-id="${item.id}"]`);
      inc.addEventListener('click', () => changeQty(item, restaurant, 1));
      dec.addEventListener('click', () => changeQty(item, restaurant, -1));
    });
  } catch (err) {
    appEl.innerHTML = `<a class="back-link" href="#/home">&larr; Back</a><div class="empty-state"><h3>Couldn't load this restaurant</h3><p>${escapeHtml(err.message)}</p></div>`;
    toast(err.message, 'error');
  }
}

function menuRowHtml(item, idx, restaurant) {
  const qty = (state.cart.restaurantId === restaurant.id && state.cart.items[item.id]) ? state.cart.items[item.id].qty : 0;
  return `
    <div class="menu-row">
      <span class="menu-idx">${String(idx + 1).padStart(2, '0')}</span>
      <div class="menu-info">
        <h4><span class="veg-dot ${item.veg ? 'veg' : 'nonveg'}"></span>${escapeHtml(item.name)}</h4>
        <p>${escapeHtml(item.description || '')}</p>
      </div>
      <span class="menu-price">${formatPrice(item.price)}</span>
      <div class="qty-control">
        <button class="qty-dec" data-id="${item.id}" aria-label="Remove one">–</button>
        <span class="qty-val" id="qty-${item.id}">${qty}</span>
        <button class="qty-inc" data-id="${item.id}" aria-label="Add one">+</button>
      </div>
    </div>
  `;
}

function changeQty(item, restaurant, delta) {
  if (state.cart.restaurantId && state.cart.restaurantId !== restaurant.id && cartItemCount() > 0) {
    const confirmSwitch = confirm(`Your cart has items from ${state.cart.restaurantName}. Start a new cart for ${restaurant.name}?`);
    if (!confirmSwitch) return;
    state.cart = { restaurantId: restaurant.id, restaurantName: restaurant.name, items: {} };
  }
  if (!state.cart.restaurantId) {
    state.cart.restaurantId = restaurant.id;
    state.cart.restaurantName = restaurant.name;
  }

  const existing = state.cart.items[item.id];
  const newQty = (existing ? existing.qty : 0) + delta;

  if (newQty <= 0) {
    delete state.cart.items[item.id];
  } else {
    state.cart.items[item.id] = { name: item.name, price: item.price, qty: newQty };
  }

  if (Object.keys(state.cart.items).length === 0) {
    state.cart.restaurantId = null;
    state.cart.restaurantName = '';
  }

  saveCart();
  const qtyEl = document.getElementById(`qty-${item.id}`);
  if (qtyEl) qtyEl.textContent = newQty > 0 ? newQty : 0;
  const cartBtn = document.getElementById('view-cart-btn');
  if (cartBtn) cartBtn.textContent = `View cart (${cartItemCount()})`;
}

// ---------- Cart drawer ----------
function ensureDrawer() {
  if (document.getElementById('cart-drawer')) return;
  const overlay = document.createElement('div');
  overlay.className = 'drawer-overlay';
  overlay.id = 'drawer-overlay';
  const drawer = document.createElement('aside');
  drawer.className = 'drawer';
  drawer.id = 'cart-drawer';
  drawer.innerHTML = `
    <div class="drawer-head">
      <h3>Your cart</h3>
      <button class="drawer-close" id="drawer-close" aria-label="Close cart">&times;</button>
    </div>
    <div class="drawer-body" id="drawer-body"></div>
    <div class="drawer-foot" id="drawer-foot"></div>
  `;
  document.body.appendChild(overlay);
  document.body.appendChild(drawer);
  overlay.addEventListener('click', closeCartDrawer);
  document.getElementById('drawer-close').addEventListener('click', closeCartDrawer);
}

function openCartDrawer() {
  ensureDrawer();
  renderCartDrawer();
  document.getElementById('drawer-overlay').classList.add('open');
  document.getElementById('cart-drawer').classList.add('open');
}
function closeCartDrawer() {
  const overlay = document.getElementById('drawer-overlay');
  const drawer = document.getElementById('cart-drawer');
  if (overlay) overlay.classList.remove('open');
  if (drawer) drawer.classList.remove('open');
}

function renderCartDrawer() {
  const body = document.getElementById('drawer-body');
  const foot = document.getElementById('drawer-foot');
  const items = Object.entries(state.cart.items);

  if (items.length === 0) {
    body.innerHTML = `<div class="empty-state"><h3>Cart is empty</h3><p>Add dishes from a restaurant to get started.</p></div>`;
    foot.innerHTML = '';
    return;
  }

  body.innerHTML = `
    <p class="detail-meta" style="margin-bottom:14px;">From <strong>${escapeHtml(state.cart.restaurantName)}</strong></p>
    ${items.map(([id, item]) => `
      <div class="cart-line">
        <div>
          <div class="cl-name">${escapeHtml(item.name)}</div>
          <div class="cl-meta">${formatPrice(item.price)} × ${item.qty}</div>
        </div>
        <div>${formatPrice(item.price * item.qty)}</div>
      </div>
    `).join('')}
  `;

  foot.innerHTML = `
    <div class="cart-total-row"><span>Total</span><span>${formatPrice(cartTotal())}</span></div>
    <button class="btn primary full" id="checkout-btn">Place order</button>
  `;
  document.getElementById('checkout-btn').addEventListener('click', placeOrder);
}

async function placeOrder() {
  if (!state.session) {
    toast('Log in to place an order', 'error');
    closeCartDrawer();
    navigate('#/auth');
    return;
  }
  const btn = document.getElementById('checkout-btn');
  btn.disabled = true;
  btn.textContent = 'Placing order…';
  try {
    const payload = {
      restaurant_id: state.cart.restaurantId,
      items: Object.entries(state.cart.items).map(([menu_item_id, item]) => ({
        menu_item_id: Number(menu_item_id),
        quantity: item.qty,
      })),
    };
    await api.placeOrder(payload);
    state.cart = { restaurantId: null, restaurantName: '', items: {} };
    saveCart();
    toast('Order placed! Track it under Orders.');
    closeCartDrawer();
    navigate('#/orders');
  } catch (err) {
    toast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = 'Place order';
  }
}

// ---------- Auth view ----------
function renderAuth() {
  const isLogin = state.authMode === 'login';
  appEl.innerHTML = `
    <div class="auth-card">
      <h2>${isLogin ? 'Welcome back' : 'Create your account'}</h2>
      <form id="auth-form">
        ${isLogin ? '' : `
        <div class="form-field">
          <label for="name">Name</label>
          <input type="text" id="name" required />
        </div>`}
        <div class="form-field">
          <label for="email">Email</label>
          <input type="email" id="email" required />
        </div>
        <div class="form-field">
          <label for="password">Password</label>
          <input type="password" id="password" minlength="6" required />
        </div>
        <div class="form-error" id="auth-error" style="display:none;"></div>
        <button class="btn primary full" type="submit">${isLogin ? 'Log in' : 'Sign up'}</button>
      </form>
      <div class="form-switch">
        ${isLogin ? "New here?" : 'Already have an account?'}
        <button id="switch-mode">${isLogin ? 'Create an account' : 'Log in'}</button>
      </div>
    </div>
  `;

  document.getElementById('switch-mode').addEventListener('click', () => {
    state.authMode = isLogin ? 'signup' : 'login';
    renderAuth();
  });

  document.getElementById('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('auth-error');
    errorEl.style.display = 'none';
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;

    try {
      let result;
      if (isLogin) {
        result = await api.login({ email, password });
      } else {
        const name = document.getElementById('name').value.trim();
        result = await api.signup({ name, email, password });
      }
      api.saveSession(result.token, result.user);
      state.session = { token: result.token, user: result.user };
      renderAuthArea();
      toast(`Welcome, ${result.user.name.split(' ')[0]}!`);
      navigate('#/home');
    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.style.display = 'block';
    } finally {
      submitBtn.disabled = false;
    }
  });
}

// ---------- Orders view ----------
async function renderOrders() {
  appEl.innerHTML = `<div class="section-head"><h2>Your orders</h2></div><div id="orders-list" class="loading-row">Fetching your orders…</div>`;
  try {
    const { orders } = await api.getOrders();
    const listEl = document.getElementById('orders-list');
    if (orders.length === 0) {
      listEl.innerHTML = `<div class="empty-state"><h3>No orders yet</h3><p>Once you place an order, it'll show up here.</p></div>`;
      return;
    }
    listEl.className = '';
    listEl.innerHTML = orders.map((order) => `
      <div class="order-card">
        <div class="order-card-head">
          <strong>Order #${order.id}</strong>
          <span class="order-status">${escapeHtml(order.status)}</span>
        </div>
        <div class="order-items-list">
          ${order.items.map((i) => `${i.quantity} × ${escapeHtml(i.name)}`).join(', ')}
        </div>
        <div class="detail-meta" style="margin-top:10px;">Total: ${formatPrice(order.total)} · ${new Date(order.created_at).toLocaleString()}</div>
      </div>
    `).join('');
  } catch (err) {
    document.getElementById('orders-list').innerHTML = `<div class="empty-state"><h3>Couldn't load orders</h3><p>${escapeHtml(err.message)}</p></div>`;
  }
}

// ---------- Main render ----------
function render() {
  const { path, param } = currentRoute();
  window.scrollTo(0, 0);
  if (path === 'restaurant' && param) return renderRestaurant(param);
  if (path === 'auth') return renderAuth();
  if (path === 'orders') return renderOrders();
  return renderHome();
}

// ---------- Init ----------
renderAuthArea();
renderCartCount();
render();
