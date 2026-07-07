// ===================================================
//  PARIWAR BAKERY ORDER SYSTEM – App Logic
//  Dual Mode: Server (file storage) + Browser (localStorage + download)
// ===================================================

// ---------- LocalStorage Helpers ----------
const DB = {
  isServer: false,     // true when Node.js server is detected
  serverBase: '',      // base URL of the server

  // ── Raw localStorage ──────────────────────────
  _get: (key) => { try { return JSON.parse(localStorage.getItem('pariwar_' + key)); } catch { return null; } },
  _set: (key, val) => { localStorage.setItem('pariwar_' + key, JSON.stringify(val)); },

  // ── Public getters (sync from localStorage) ───
  users    () { return this._get('users')    || DEFAULT_USERS;    },
  products () { return this._get('products') || DEFAULT_PRODUCTS; },
  orders   () { return this._get('orders')   || [];               },

  // ── Public setters (localStorage + async server sync) ──
  saveUsers (u) {
    this._set('users', u);
    if (this.isServer) this._syncToServer('users', u);
  },
  saveProducts (p) {
    this._set('products', p);
    if (this.isServer) this._syncToServer('products', p);
  },
  saveOrders (o) {
    this._set('orders', o);
    if (this.isServer) this._syncToServer('orders', o);
  },

  // ── Background server sync (fire-and-forget) ──
  _syncToServer (key, data) {
    fetch(`${this.serverBase}/api/data/${key}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(data),
    }).catch(() => {}); // Silent fail – localStorage already updated
  },

  // ── Save challan to server file ───────────────
  async saveChallanToServer (challanNumber, html) {
    if (!this.isServer) return false;
    try {
      const res = await fetch(`${this.serverBase}/api/challan`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ challanNumber, html }),
      });
      const data = await res.json();
      return data.ok;
    } catch { return false; }
  },

  // ── Detect server and load data from files ────
  async init () {
    // Detect if server is running
    try {
      const res = await fetch('/api/status', {
        signal: AbortSignal.timeout(1500),
      });
      if (res.ok) {
        const info    = await res.json();
        this.isServer = info.ok === true;
        this.serverBase = '';
      }
    } catch {
      this.isServer = false;
    }

    if (this.isServer) {
      // Load data from server files (override localStorage)
      try {
        const [orders, users, products] = await Promise.all([
          fetch('/api/data/orders').then(r   => r.json()).catch(() => null),
          fetch('/api/data/users').then(r    => r.json()).catch(() => null),
          fetch('/api/data/products').then(r => r.json()).catch(() => null),
        ]);
        if (orders   && Array.isArray(orders))   this._set('orders',   orders);
        if (users    && Array.isArray(users))     this._set('users',    users);
        if (products && Array.isArray(products))  this._set('products', products);
      } catch { /* use localStorage defaults */ }
    }

    // Seed defaults if still empty
    if (!this._get('users'))    this._set('users',    DEFAULT_USERS);
    if (!this._get('products')) this._set('products', DEFAULT_PRODUCTS);
    if (!this._get('orders'))   this._set('orders',   []);

    // Sync defaults to server if it's the first run
    if (this.isServer) {
      const existingUsers = await fetch('/api/data/users').then(r => r.json()).catch(() => null);
      if (!existingUsers) {
        this._syncToServer('users',    this._get('users'));
        this._syncToServer('products', this._get('products'));
        this._syncToServer('orders',   this._get('orders'));
      }
    }

    updateServerBadge();
  },
};

// ---------- App State ----------
let STATE = {
  user: null,
  cart: {},
  currentPage: '',
};

// ---------- ID Generator ----------
function genId (prefix = 'ORD') {
  const ts   = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substr(2, 4).toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

// ---------- Date Helpers ----------
function fmtDateTime (iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
}
function fmtDate (iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}
function nowISO () { return new Date().toISOString(); }

function updateClock () {
  const el = document.getElementById('header-clock');
  if (el) {
    el.textContent = new Date().toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    });
  }
}

// ---------- Server Status Badge ----------
function updateServerBadge () {
  const badge = document.getElementById('server-mode-badge');
  if (!badge) return;
  if (DB.isServer) {
    badge.innerHTML = `<span class="server-badge server-online">💾 Server Mode – Files Saved</span>`;
    badge.title = 'Data is being saved to project folder files';
  } else {
    badge.innerHTML = `<span class="server-badge server-offline">🌐 Browser Mode – localStorage</span>`;
    badge.title = 'Running without server. Data saved in browser localStorage.';
  }
}

// ===================================================
//  AUTH
// ===================================================
function doLogin () {
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const errorEl  = document.getElementById('login-error');

  const users = DB.users();
  const user  = users.find(u => u.username === username && u.password === password);

  if (!user) {
    errorEl.textContent = '❌ Invalid username or password. Please try again.';
    errorEl.style.display = 'block';
    shakeElement(document.querySelector('.login-card'));
    return;
  }

  errorEl.style.display = 'none';
  STATE.user = user;
  STATE.cart = {};

  document.getElementById('login-page').style.display = 'none';
  document.getElementById('app-shell').style.display  = 'flex';

  showShell(user.role);
  showToast('Welcome back!', `Hello, ${user.name} 👋`, 'success');
}

function doLogout () {
  STATE.user = null;
  STATE.cart = {};
  document.getElementById('login-page').style.display = 'flex';
  document.getElementById('app-shell').style.display  = 'none';
  document.getElementById('login-username').value = '';
  document.getElementById('login-password').value = '';
}

// ===================================================
//  SHELL RENDERING
// ===================================================
function showShell (role) {
  renderSidebar(role);
  updateServerBadge();
  if (role === 'employee') showPage('emp-order');
  if (role === 'manager')  showPage('mgr-orders');
  if (role === 'admin')    showPage('adm-dashboard');
}

function renderSidebar (role) {
  const user     = STATE.user;
  const initials = user.name.split(' ').map(w => w[0]).join('').substr(0, 2).toUpperCase();

  document.getElementById('sb-avatar').textContent = initials;
  document.getElementById('sb-name').textContent   = user.name;
  document.getElementById('sb-role').textContent   =
    role === 'employee' ? `🏪 ${user.outlet}` :
    role === 'manager'  ? '🏭 Factory Manager' : '👑 Admin';

  const navEl    = document.getElementById('sidebar-nav');
  navEl.innerHTML = '';

  const navItems =
    role === 'employee' ? [
      { id: 'emp-order',   icon: '🛒', label: 'Place Order'  },
      { id: 'emp-history', icon: '📋', label: 'My Orders'    },
    ] :
    role === 'manager' ? [
      { id: 'mgr-orders',  icon: '📦', label: 'Received Orders', badge: 'pending' },
      { id: 'mgr-history', icon: '📋', label: 'Order History' },
      { id: 'mgr-challans',icon: '🖨',  label: 'Saved Challans'  },
    ] : [
      { id: 'adm-dashboard', icon: '📊', label: 'Dashboard'         },
      { id: 'adm-orders',    icon: '📋', label: 'All Orders'         },
      { id: 'adm-analytics', icon: '📈', label: 'Product Analytics'  },
      { id: 'adm-challans',  icon: '🖨',  label: 'Saved Challans'     },
      { id: 'adm-users',     icon: '👥', label: 'Manage Users'       },
      { id: 'adm-products',  icon: '🍞', label: 'Manage Products'    },
    ];

  navItems.forEach(item => {
    const el = document.createElement('div');
    el.className = 'nav-item';
    el.id        = 'nav-' + item.id;
    el.setAttribute('data-page', item.id);

    let badgeHTML = '';
    if (item.badge === 'pending') {
      const cnt = DB.orders().filter(o => o.status === 'pending').length;
      if (cnt > 0) badgeHTML = `<span class="nav-badge">${cnt}</span>`;
    }

    el.innerHTML = `<span class="nav-icon">${item.icon}</span><span>${item.label}</span>${badgeHTML}`;
    el.addEventListener('click', () => showPage(item.id));
    navEl.appendChild(el);
  });
}

function updateManagerBadge () {
  const badge = document.querySelector('#nav-mgr-orders .nav-badge');
  const cnt   = DB.orders().filter(o => o.status === 'pending').length;
  if (badge) {
    badge.textContent   = cnt;
    badge.style.display = cnt > 0 ? '' : 'none';
  } else if (cnt > 0) {
    const nav = document.getElementById('nav-mgr-orders');
    if (nav) {
      const b = document.createElement('span');
      b.className   = 'nav-badge';
      b.textContent = cnt;
      nav.appendChild(b);
    }
  }
}

function showPage (pageId) {
  STATE.currentPage = pageId;

  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const navEl = document.getElementById('nav-' + pageId);
  if (navEl) navEl.classList.add('active');

  const contentArea = document.getElementById('content-area');
  contentArea.innerHTML = '';

  const titles = {
    'emp-order':     ['🛒 Place Order',       'Browse items and add to cart'],
    'emp-history':   ['📋 My Orders',          'Track your order history'],
    'mgr-orders':    ['📦 Received Orders',    'Manage incoming orders from outlets'],
    'mgr-history':   ['📋 Order History',      'All dispatched and received orders'],
    'mgr-challans':  ['🖨 Saved Challans',     'View and reopen saved challan files'],
    'adm-dashboard': ['📊 Dashboard',          'Overview of all bakery orders'],
    'adm-orders':    ['📋 All Orders',          'Complete order history with filters'],
    'adm-analytics': ['📈 Product Analytics',  'Item-wise order quantity analysis'],
    'adm-challans':  ['🖨 Saved Challans',     'View all saved challan files'],
    'adm-users':     ['👥 Manage Users',       'Add and manage employees & managers'],
    'adm-products':  ['🍞 Manage Products',    'Add and manage bakery product catalog'],
  };

  const [title, sub] = titles[pageId] || ['Dashboard', ''];
  document.getElementById('page-title').textContent = title;
  document.getElementById('page-sub').textContent   = sub;

  const renderers = {
    'emp-order':     renderEmployeeOrderPage,
    'emp-history':   renderEmployeeHistoryPage,
    'mgr-orders':    renderManagerOrdersPage,
    'mgr-history':   renderManagerHistoryPage,
    'mgr-challans':  renderChallansPage,
    'adm-dashboard': renderAdminDashboard,
    'adm-orders':    renderAdminOrders,
    'adm-analytics': renderAdminAnalytics,
    'adm-challans':  renderChallansPage,
    'adm-users':     renderAdminUsers,
    'adm-products':  renderAdminProducts,
  };

  if (renderers[pageId]) renderers[pageId](contentArea);
}

// ===================================================
//  EMPLOYEE – ORDER PAGE
// ===================================================
function renderEmployeeOrderPage (container) {
  const products   = DB.products();
  const categories = [...new Set(products.map(p => p.category))];

  container.innerHTML = `
    <div style="display:flex;gap:20px;align-items:flex-start;" class="employee-layout">
      <div style="flex:1;min-width:0;">
        <div class="filter-bar">
          <div class="search-box" style="flex:1;">
            <span class="search-icon">🔍</span>
            <input type="text" id="product-search" placeholder="Search items (English or Marathi)…" oninput="filterProducts()">
          </div>
          <select class="form-control" id="cat-filter" onchange="filterProducts()" style="max-width:160px;">
            <option value="">All Categories</option>
            ${categories.map(c => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>
        <div class="product-grid" id="product-grid"></div>
      </div>
      <div style="width:300px;flex-shrink:0;" class="cart-col">
        <div class="cart-panel">
          <div class="cart-header">
            <span>🛒</span>
            <h3>Order Cart</h3>
            <span class="cart-count" id="cart-count">0</span>
          </div>
          <div class="cart-items" id="cart-items">
            <div class="cart-empty">
              <div class="empty-icon">🛒</div>
              <p>Add items from the product list</p>
            </div>
          </div>
          <div class="cart-footer">
            <div class="cart-total">
              <span class="total-label">Total Amount</span>
              <span class="total-val" id="cart-total">₹0</span>
            </div>
            <textarea class="note-input" id="order-note" placeholder="Add a note for factory (optional)…" rows="2"></textarea>
            <button class="btn btn-primary" style="width:100%;" onclick="placeOrder()">
              ✅ Place Order
            </button>
          </div>
        </div>
      </div>
    </div>`;

  renderProductGrid();
}

function renderProductGrid () {
  const grid     = document.getElementById('product-grid');
  if (!grid) return;
  const products = DB.products();
  const search   = (document.getElementById('product-search')?.value || '').toLowerCase();
  const cat      = document.getElementById('cat-filter')?.value || '';

  const filtered = products.filter(p => {
    const matchSearch = !search || p.nameEn.toLowerCase().includes(search) || p.nameMr.includes(search);
    const matchCat    = !cat || p.category === cat;
    return matchSearch && matchCat;
  });

  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="empty-icon">🔍</div><h3>No items found</h3><p>Try a different search</p></div>`;
    return;
  }

  grid.innerHTML = filtered.map(p => {
    const qty = STATE.cart[p.id] || 0;
    return `
      <div class="product-card ${qty > 0 ? 'in-cart' : ''}" id="pc-${p.id}">
        ${qty > 0 ? '<span style="position:absolute;top:10px;right:10px;font-size:0.75rem;background:var(--success);color:#fff;border-radius:999px;padding:2px 8px;font-weight:700;">✓ In Cart</span>' : ''}
        <span class="product-emoji">${p.emoji}</span>
        <div class="product-name-en">${p.nameEn}</div>
        <div class="product-name-mr">${p.nameMr}</div>
        <div class="product-price">₹${p.price} / ${p.unit}</div>
        <div class="qty-control">
          <button class="qty-btn" onclick="changeQty('${p.id}', -1)">−</button>
          <span class="qty-display" id="qty-${p.id}">${qty}</span>
          <button class="qty-btn" onclick="changeQty('${p.id}', 1)">+</button>
        </div>
      </div>`;
  }).join('');
}

function filterProducts () { renderProductGrid(); }

function changeQty (productId, delta) {
  const cur  = STATE.cart[productId] || 0;
  const next = Math.max(0, cur + delta);
  if (next === 0) delete STATE.cart[productId];
  else STATE.cart[productId] = next;

  const qtyEl = document.getElementById(`qty-${productId}`);
  if (qtyEl) qtyEl.textContent = next;

  const card = document.getElementById(`pc-${productId}`);
  if (card) {
    card.classList.toggle('in-cart', next > 0);
    const inCartBadge = card.querySelector('span[style*="position:absolute"]');
    if (next > 0 && !inCartBadge) {
      const badge = document.createElement('span');
      badge.style.cssText = 'position:absolute;top:10px;right:10px;font-size:0.75rem;background:var(--success);color:#fff;border-radius:999px;padding:2px 8px;font-weight:700;';
      badge.textContent   = '✓ In Cart';
      card.appendChild(badge);
    } else if (next === 0 && inCartBadge) {
      inCartBadge.remove();
    }
  }
  renderCart();
}

function renderCart () {
  const products    = DB.products();
  const cartItemsEl = document.getElementById('cart-items');
  const cartCountEl = document.getElementById('cart-count');
  const cartTotalEl = document.getElementById('cart-total');
  if (!cartItemsEl) return;

  const cartEntries = Object.entries(STATE.cart).filter(([, q]) => q > 0);

  if (!cartEntries.length) {
    cartItemsEl.innerHTML = `<div class="cart-empty"><div class="empty-icon">🛒</div><p>Add items from the product list</p></div>`;
    if (cartCountEl) cartCountEl.textContent = '0';
    if (cartTotalEl) cartTotalEl.textContent = '₹0';
    return;
  }

  let total = 0;
  cartItemsEl.innerHTML = cartEntries.map(([pid, qty]) => {
    const p = products.find(x => x.id === pid);
    if (!p) return '';
    total += p.price * qty;
    return `
      <div class="cart-item">
        <span class="cart-item-icon">${p.emoji}</span>
        <div class="cart-item-info">
          <div class="cart-item-name">${p.nameEn}</div>
          <div class="cart-item-mr">${p.nameMr}</div>
        </div>
        <span class="cart-item-qty">× ${qty}</span>
        <button class="cart-remove" onclick="changeQty('${pid}', -${qty})" title="Remove">✕</button>
      </div>`;
  }).join('');

  if (cartCountEl) cartCountEl.textContent = cartEntries.length;
  if (cartTotalEl) cartTotalEl.textContent = `₹${total}`;
}

function placeOrder () {
  const cartEntries = Object.entries(STATE.cart).filter(([, q]) => q > 0);
  if (!cartEntries.length) {
    showToast('Empty Cart', 'Please add items to your cart first.', 'warning');
    return;
  }

  const products    = DB.products();
  const user        = STATE.user;
  const note        = document.getElementById('order-note')?.value.trim() || '';
  let   totalAmount = 0;

  const items = cartEntries.map(([pid, qty]) => {
    const p    = products.find(x => x.id === pid);
    totalAmount += p.price * qty;
    return { productId: pid, nameEn: p.nameEn, nameMr: p.nameMr, emoji: p.emoji, qty, price: p.price, unit: p.unit };
  });

  const order = {
    id: genId('ORD'),
    employeeId: user.id, employeeName: user.name, employeeNameMr: user.nameMr,
    outlet: user.outlet,
    items, totalAmount, note,
    status: 'pending',
    placedAt: nowISO(),
    dispatchedAt: null, receivedAt: null,
    managerId: null, managerName: null, challanNumber: null,
  };

  const orders = DB.orders();
  orders.unshift(order);
  DB.saveOrders(orders); // Saves to localStorage + server file

  STATE.cart = {};
  renderProductGrid();
  renderCart();
  showToast('Order Placed! 🎉', `Order ${order.id} sent to factory.`, 'success');
  if (DB.isServer) showToast('💾 Saved', 'Order saved to project folder.', 'info');
  confettiEffect();
}

// ===================================================
//  EMPLOYEE – ORDER HISTORY
// ===================================================
function renderEmployeeHistoryPage (container) {
  const user   = STATE.user;
  const orders = DB.orders().filter(o => o.employeeId === user.id);

  container.innerHTML = `
    <div style="display:flex;gap:12px;margin-bottom:20px;flex-wrap:wrap;">
      <div class="stat-card" style="flex:1;min-width:140px;">
        <div class="stat-icon orange">📦</div>
        <div class="stat-info"><div class="stat-label">Total Orders</div><div class="stat-value">${orders.length}</div></div>
      </div>
      <div class="stat-card" style="flex:1;min-width:140px;">
        <div class="stat-icon orange">⏳</div>
        <div class="stat-info"><div class="stat-label">Pending</div><div class="stat-value">${orders.filter(o=>o.status==='pending').length}</div></div>
      </div>
      <div class="stat-card" style="flex:1;min-width:140px;">
        <div class="stat-icon blue">🚚</div>
        <div class="stat-info"><div class="stat-label">Dispatched</div><div class="stat-value">${orders.filter(o=>o.status==='dispatched').length}</div></div>
      </div>
      <div class="stat-card" style="flex:1;min-width:140px;">
        <div class="stat-icon green">✅</div>
        <div class="stat-info"><div class="stat-label">Received</div><div class="stat-value">${orders.filter(o=>o.status==='received').length}</div></div>
      </div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-bottom:16px;">
      <button class="btn btn-outline btn-sm" onclick="downloadMyOrdersCSV()">⬇ Download My Orders</button>
    </div>
    <div id="emp-orders-list"></div>`;

  const el = document.getElementById('emp-orders-list');
  if (!orders.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><h3>No orders yet</h3><p>Place your first order from the Order page.</p></div>`;
  } else {
    el.innerHTML = orders.map(o => orderCardHTML(o, 'employee')).join('');
  }
}

function downloadMyOrdersCSV () {
  const user   = STATE.user;
  const orders = DB.orders().filter(o => o.employeeId === user.id);
  exportToCSV(orders, `MyOrders_${user.name.replace(' ','_')}`);
}

// ===================================================
//  MANAGER – ORDERS
// ===================================================
function renderManagerOrdersPage (container) {
  const pendingOrders = DB.orders().filter(o => o.status === 'pending');
  container.innerHTML = `
    <div class="filter-bar">
      <div class="search-box" style="flex:1;">
        <span class="search-icon">🔍</span>
        <input type="text" id="mgr-search" placeholder="Search by employee or outlet…" oninput="filterManagerOrders()">
      </div>
    </div>
    <div id="mgr-pending-list"></div>`;
  renderMgrPendingList(pendingOrders);
}

function filterManagerOrders () {
  const q      = (document.getElementById('mgr-search')?.value || '').toLowerCase();
  const orders = DB.orders().filter(o =>
    o.status === 'pending' &&
    (!q || o.employeeName.toLowerCase().includes(q) || o.outlet.toLowerCase().includes(q))
  );
  renderMgrPendingList(orders);
}

function renderMgrPendingList (orders) {
  const el = document.getElementById('mgr-pending-list');
  if (!el) return;
  if (!orders.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">✅</div><h3>No pending orders</h3><p>All orders have been dispatched!</p></div>`;
    return;
  }
  el.innerHTML = orders.map(o => orderCardHTML(o, 'manager')).join('');
}

function renderManagerHistoryPage (container) {
  const orders = DB.orders().filter(o => o.status !== 'pending');
  container.innerHTML = `
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-bottom:16px;">
      <button class="btn btn-outline btn-sm" onclick="exportOrdersCSV()">⬇ Download All CSV</button>
      <button class="btn btn-outline btn-sm" onclick="downloadOrdersJSON()">⬇ Download JSON</button>
    </div>
    <div id="mgr-history-list"></div>`;

  const el = document.getElementById('mgr-history-list');
  if (!orders.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><h3>No history yet</h3><p>Dispatched orders will appear here.</p></div>`;
  } else {
    el.innerHTML = orders.map(o => orderCardHTML(o, 'manager-history')).join('');
  }
}

// ===================================================
//  CHALLANS PAGE (Manager + Admin)
// ===================================================
async function renderChallansPage (container) {
  container.innerHTML = `
    <div id="challan-page-content">
      <div class="empty-state"><div class="empty-icon">⏳</div><p>Loading saved challans…</p></div>
    </div>`;

  const el = document.getElementById('challan-page-content');

  if (DB.isServer) {
    // Load from server
    try {
      const challans = await fetch('/api/challans').then(r => r.json());
      if (!challans.length) {
        el.innerHTML = `<div class="empty-state"><div class="empty-icon">🖨</div><h3>No challans saved yet</h3><p>Challans are saved automatically when you click "Generate Challan".</p></div>`;
        return;
      }
      el.innerHTML = `
        <div style="margin-bottom:14px;">
          <span style="font-size:0.875rem;color:var(--text-muted);">${challans.length} challan(s) saved in <code>challans\\</code> folder</span>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Challan Number</th><th>File Name</th><th>Size</th><th>Saved On</th><th>Actions</th></tr></thead>
          <tbody>
            ${challans.map(c => `
              <tr>
                <td><strong>${c.challanNumber}</strong></td>
                <td><code style="font-size:0.8rem;">${c.filename}</code></td>
                <td class="td-muted">${(c.sizeBytes/1024).toFixed(1)} KB</td>
                <td class="td-muted">${fmtDateTime(c.createdAt)}</td>
                <td>
                  <a href="/api/challan/${c.filename}" target="_blank" class="btn btn-outline btn-sm">👁 Open</a>
                </td>
              </tr>`).join('')}
          </tbody>
        </table></div>`;
    } catch {
      el.innerHTML = `<div class="empty-state"><div class="empty-icon">❌</div><h3>Could not load challans</h3><p>Server error. Try refreshing.</p></div>`;
    }
  } else {
    // Not server mode
    el.innerHTML = `
      <div class="card">
        <div class="card-body" style="text-align:center;padding:40px;">
          <div style="font-size:3rem;margin-bottom:16px;">🖨</div>
          <h3 style="margin-bottom:8px;">Challan File Storage</h3>
          <p style="color:var(--text-muted);margin-bottom:20px;">
            To save challans as files in your project folder, you need to run the app<br>
            using the <strong>server mode</strong> (double-click <code>start.bat</code>).
          </p>
          <p style="font-size:0.875rem;color:var(--text-muted);">
            In browser mode, challans can still be <strong>printed or saved as PDF</strong> 
            from the browser's print dialog when you click "Generate Challan".
          </p>
          <div style="margin-top:24px;background:var(--cream-2);border:1px solid var(--border);border-radius:var(--radius-md);padding:16px;text-align:left;font-size:0.875rem;">
            <strong>📁 To enable file saving:</strong><br>
            1. Install Node.js from <a href="https://nodejs.org" target="_blank" style="color:var(--primary);">nodejs.org</a><br>
            2. Double-click <code>start.bat</code> in your project folder<br>
            3. Open <a href="http://localhost:3000" style="color:var(--primary);">http://localhost:3000</a>
          </div>
        </div>
      </div>`;
  }
}

// ===================================================
//  ORDER CARD HTML (shared)
// ===================================================
function orderCardHTML (o, viewAs) {
  const statusBadge = {
    pending:    `<span class="badge badge-pending"><span class="status-dot"></span>Pending</span>`,
    dispatched: `<span class="badge badge-dispatched"><span class="status-dot"></span>Dispatched</span>`,
    received:   `<span class="badge badge-received"><span class="status-dot"></span>Received</span>`,
  }[o.status] || '';

  const itemRows = o.items.map(item =>
    `<tr>
      <td>${item.emoji || '🍞'}</td>
      <td><strong>${item.nameEn}</strong><br><span class="td-muted">${item.nameMr}</span></td>
      <td><strong>${item.qty}</strong> ${item.unit || ''}</td>
      <td>₹${item.price * item.qty}</td>
    </tr>`
  ).join('');

  let footerBtns = '';
  if (viewAs === 'manager') {
    footerBtns = `
      <button class="btn btn-outline btn-sm" onclick="openChallan('${o.id}')">🖨 Generate Challan</button>
      <button class="btn btn-primary btn-sm pulse" onclick="dispatchOrder('${o.id}')">🚚 Mark Dispatched</button>`;
  } else if (viewAs === 'employee' && o.status === 'dispatched') {
    footerBtns = `
      <button class="btn btn-success btn-sm pulse" onclick="confirmReceived('${o.id}')">✅ Order Received</button>`;
  } else if (viewAs === 'employee' || viewAs === 'manager-history') {
    footerBtns = `<span style="font-size:0.8rem;color:var(--text-muted);">
      ${o.status === 'received'
        ? `✅ Received on ${fmtDate(o.receivedAt)}`
        : `📦 Dispatched on ${fmtDate(o.dispatchedAt)}`}
    </span>`;
  }

  const challanInfo = o.challanNumber
    ? `<span style="font-size:0.78rem;color:var(--text-muted);">Challan: <strong>${o.challanNumber}</strong></span>` : '';

  return `
    <div class="order-card" id="oc-${o.id}">
      <div class="order-card-header">
        <span class="order-id-badge">#${o.id}</span>
        <div class="order-meta">
          <div class="emp-name">${o.employeeName} <span style="font-size:0.78rem;color:var(--text-muted);">(${o.employeeNameMr || ''})</span></div>
          <div class="emp-outlet">🏪 ${o.outlet}</div>
        </div>
        ${statusBadge}
        <div class="order-time">🕐 ${fmtDateTime(o.placedAt)}</div>
      </div>
      <table class="order-items-table">
        <thead><tr><th>&nbsp;</th><th>Item</th><th>Qty</th><th>Amount</th></tr></thead>
        <tbody>${itemRows}</tbody>
        <tfoot>
          <tr>
            <td colspan="3" style="padding:10px 20px;text-align:right;font-weight:700;color:var(--text-mid);">Total</td>
            <td style="padding:10px 20px;font-family:'Outfit',sans-serif;font-size:1.05rem;font-weight:800;color:var(--primary-dark);">₹${o.totalAmount}</td>
          </tr>
        </tfoot>
      </table>
      ${o.note ? `<div style="padding:8px 20px 4px;"><span style="font-size:0.8rem;color:var(--text-muted);">📝 Note: ${o.note}</span></div>` : ''}
      <div class="order-card-footer">
        ${challanInfo}
        ${footerBtns}
      </div>
    </div>`;
}

// ===================================================
//  MANAGER ACTIONS
// ===================================================
function dispatchOrder (orderId) {
  const orders     = DB.orders();
  const idx        = orders.findIndex(o => o.id === orderId);
  if (idx < 0) return;
  const challanNum = `CH-${Date.now().toString(36).toUpperCase()}`;
  orders[idx].status        = 'dispatched';
  orders[idx].dispatchedAt  = nowISO();
  orders[idx].managerId     = STATE.user.id;
  orders[idx].managerName   = STATE.user.name;
  orders[idx].challanNumber = challanNum;
  DB.saveOrders(orders);
  updateManagerBadge();
  showToast('Order Dispatched 🚚', `Challan: ${challanNum}`, 'success');
  showPage('mgr-orders');
}

function confirmReceived (orderId) {
  const orders = DB.orders();
  const idx    = orders.findIndex(o => o.id === orderId);
  if (idx < 0) return;
  orders[idx].status     = 'received';
  orders[idx].receivedAt = nowISO();
  DB.saveOrders(orders);
  showToast('Order Received ✅', 'Thank you for confirming!', 'success');
  confettiEffect();
  showPage('emp-history');
}

// ===================================================
//  CHALLAN – Generate, Save to File & Browser Print
// ===================================================
function buildChallanHTML (order, managerUser) {
  const itemRows = order.items.map((item, i) =>
    `<tr style="border-bottom:1px solid #eee;">
      <td style="padding:8px 6px;">${i + 1}</td>
      <td style="padding:8px 6px;"><strong>${item.nameEn}</strong><br><span style="font-size:0.8rem;color:#666;">${item.nameMr}</span></td>
      <td style="padding:8px 6px;text-align:center;">${item.qty}</td>
      <td style="padding:8px 6px;text-align:center;">${item.unit || '—'}</td>
      <td style="padding:8px 6px;text-align:right;">₹${item.price}</td>
      <td style="padding:8px 6px;text-align:right;font-weight:700;">₹${item.price * item.qty}</td>
    </tr>`
  ).join('');

  const dispatchTime = fmtDateTime(order.dispatchedAt || nowISO());

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Challan – ${order.challanNumber || order.id}</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:Arial,sans-serif;color:#1a1a1a;font-size:13px;padding:24px}
    .header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:20px}
    .brand-name{font-size:24px;font-weight:800;color:#7C2D12}
    .brand-sub{font-size:11px;color:#666}
    .challan-no .no{font-size:18px;font-weight:800;color:#F97316;text-align:right}
    hr{border:none;border-top:2px dashed #F97316;margin:12px 0}
    .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:18px}
    .info-box{border:1px solid #eee;border-radius:8px;padding:12px}
    .info-box label{font-size:10px;font-weight:700;text-transform:uppercase;color:#999;display:block;margin-bottom:4px;letter-spacing:.5px}
    .info-box p{font-size:13px;font-weight:600;color:#1a1a1a}
    .info-box span{font-size:11px;color:#666}
    table{width:100%;border-collapse:collapse;margin-bottom:16px}
    thead{background:#7C2D12;color:#fff}
    thead th{padding:8px 6px;text-align:left;font-size:11px;font-weight:700;text-transform:uppercase}
    thead th:nth-child(3),thead th:nth-child(4){text-align:center}
    thead th:nth-child(5),thead th:nth-child(6){text-align:right}
    .total-row{background:#FFF7ED;border-top:2px solid #F97316}
    .sign-section{display:flex;justify-content:space-between;margin-top:40px}
    .sign-box{text-align:center;width:160px}
    .sign-line{border-top:1px solid #1a1a1a;padding-top:6px;font-size:11px;color:#666}
    .footer-note{margin-top:24px;font-size:11px;color:#999;border-top:1px solid #eee;padding-top:12px;text-align:center}
    @media print{.no-print{display:none!important}}
  </style>
</head>
<body>
  <div class="no-print" style="text-align:right;margin-bottom:16px;">
    <button onclick="window.print()" style="background:#F97316;color:#fff;border:none;padding:10px 22px;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer;">🖨 Print / Save PDF</button>
    <button onclick="window.close()" style="background:#eee;color:#444;border:none;padding:10px 18px;border-radius:8px;font-size:14px;cursor:pointer;margin-left:8px;">✕ Close</button>
  </div>
  <div class="header">
    <div>
      <div class="brand-name">🍞 Pariwar Bakery</div>
      <div class="brand-sub">Factory – Delivery Challan</div>
    </div>
    <div class="challan-no">
      <div class="no">${order.challanNumber || 'DRAFT'}</div>
      <div style="font-size:11px;color:#666;text-align:right;">Challan No.</div>
    </div>
  </div>
  <hr>
  <div class="info-grid">
    <div class="info-box">
      <label>Employee / Outlet</label>
      <p>${order.employeeName}</p>
      <span>${order.outlet}</span>
    </div>
    <div class="info-box">
      <label>Order Details</label>
      <p>Order ID: ${order.id}</p>
      <span>Placed: ${fmtDateTime(order.placedAt)}</span>
    </div>
    <div class="info-box">
      <label>Dispatched By (Manager)</label>
      <p>${managerUser.name}</p>
      <span>${dispatchTime}</span>
    </div>
    <div class="info-box">
      <label>Factory</label>
      <p>Main Production Factory</p>
      <span>Pariwar Bakery</span>
    </div>
  </div>
  <table>
    <thead>
      <tr><th>#</th><th>Item Name</th><th>Qty</th><th>Unit</th><th>Rate</th><th>Amount</th></tr>
    </thead>
    <tbody>${itemRows}</tbody>
    <tfoot>
      <tr class="total-row">
        <td colspan="5" style="text-align:right;padding:10px 6px;font-weight:700;">Total Amount</td>
        <td style="text-align:right;padding:10px 6px;font-size:16px;font-weight:800;color:#F97316;">₹${order.totalAmount}</td>
      </tr>
    </tfoot>
  </table>
  ${order.note ? `<div style="background:#FFF7ED;border:1px solid #FDBA74;border-radius:8px;padding:10px 14px;font-size:12px;margin-bottom:16px;"><strong>Note:</strong> ${order.note}</div>` : ''}
  <div class="sign-section">
    <div class="sign-box"><div class="sign-line">Manager Signature<br>${managerUser.name}</div></div>
    <div class="sign-box"><div class="sign-line">Received By<br>${order.employeeName}</div></div>
  </div>
  <div class="footer-note">This challan is computer generated. | Pariwar Bakery – Internal Use Only</div>
</body>
</html>`;
}

async function openChallan (orderId) {
  const order = DB.orders().find(o => o.id === orderId);
  if (!order) return;

  const manager = STATE.user;

  // Ensure challanNumber exists before saving.
  // Manager flow sets it on "Mark Dispatched", but users might click
  // "Generate Challan" before dispatch.
  if (DB.isServer && !order.challanNumber) {
    // Assign missing dispatched metadata as well (so challan has timestamps).
    order.status = order.status === 'pending' ? 'dispatched' : order.status;
    order.dispatchedAt = order.dispatchedAt || nowISO();
    order.managerId     = order.managerId || manager?.id;
    order.managerName   = order.managerName || manager?.name;
    order.challanNumber = order.challanNumber || `CH-${Date.now().toString(36).toUpperCase()}`;

    DB.saveOrders(DB.orders());
  }

  const challanHTML = buildChallanHTML(order, manager);

  // Option A: Save to server file (only when challanNumber exists)
  if (DB.isServer && order.challanNumber) {
    const saved = await DB.saveChallanToServer(order.challanNumber, challanHTML);
    if (saved) {
      showToast('💾 Challan Saved', `Saved to challans\\${order.challanNumber}.html`, 'success');
    } else {
      showToast('⚠️ Challan not saved', 'Server could not save the challan file.', 'warning');
    }
  }

  // Option B: Always open in new window (browser print / save as PDF)
  const win = window.open('', '_blank', 'width=820,height=720');
  if (win) {
    win.document.write(challanHTML);
    win.document.close();
  }
}


// ===================================================
//  ADMIN – DASHBOARD
// ===================================================
function renderAdminDashboard (container) {
  const orders   = DB.orders();
  const users    = DB.users();

  const totalOrders    = orders.length;
  const pendingOrders  = orders.filter(o => o.status === 'pending').length;
  const dispatchedOrds = orders.filter(o => o.status === 'dispatched').length;
  const receivedOrds   = orders.filter(o => o.status === 'received').length;
  const totalRevenue   = orders.reduce((s, o) => s + (o.totalAmount || 0), 0);
  const employees      = users.filter(u => u.role === 'employee').length;

  const recent = orders.slice(0, 5);

  const qtyMap = {};
  orders.forEach(o => o.items.forEach(item => {
    qtyMap[item.nameEn] = (qtyMap[item.nameEn] || 0) + item.qty;
  }));
  const topProducts = Object.entries(qtyMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxQty      = topProducts[0]?.[1] || 1;

  const storageModeCard = `
    <div class="card" style="margin-bottom:20px;border-left:4px solid ${DB.isServer ? 'var(--success)' : 'var(--warning)'};">
      <div class="card-body" style="padding:16px 20px;">
        <div style="display:flex;align-items:center;gap:14px;">
          <div style="font-size:2rem;">${DB.isServer ? '💾' : '🌐'}</div>
          <div>
            <div style="font-weight:700;font-size:0.95rem;">
              ${DB.isServer ? '✅ Server Mode Active – Files are being saved to project folder' : '⚠️ Browser Mode – Data in localStorage only'}
            </div>
            <div style="font-size:0.8rem;color:var(--text-muted);margin-top:3px;">
              ${DB.isServer
                ? `Orders → <code>data/orders.json</code> &nbsp;|&nbsp; Challans → <code>challans/*.html</code>`
                : `To save files to disk: Install Node.js and run <code>start.bat</code>`}
            </div>
          </div>
        </div>
      </div>
    </div>`;

  container.innerHTML = `
    ${storageModeCard}
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-icon orange">📦</div><div class="stat-info"><div class="stat-label">Total Orders</div><div class="stat-value">${totalOrders}</div></div></div>
      <div class="stat-card"><div class="stat-icon orange">⏳</div><div class="stat-info"><div class="stat-label">Pending</div><div class="stat-value">${pendingOrders}</div></div></div>
      <div class="stat-card"><div class="stat-icon blue">🚚</div><div class="stat-info"><div class="stat-label">Dispatched</div><div class="stat-value">${dispatchedOrds}</div></div></div>
      <div class="stat-card"><div class="stat-icon green">✅</div><div class="stat-info"><div class="stat-label">Received</div><div class="stat-value">${receivedOrds}</div></div></div>
      <div class="stat-card"><div class="stat-icon green">💰</div><div class="stat-info"><div class="stat-label">Total Value</div><div class="stat-value" style="font-size:1.4rem;">₹${totalRevenue.toLocaleString('en-IN')}</div></div></div>
      <div class="stat-card"><div class="stat-icon purple">👥</div><div class="stat-info"><div class="stat-label">Employees</div><div class="stat-value">${employees}</div></div></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;" class="dash-grid">
      <div class="card">
        <div class="card-header">
          <h3>🕐 Recent Orders</h3>
          <button class="btn btn-ghost btn-sm" onclick="showPage('adm-orders')">View All</button>
        </div>
        <div class="card-body" style="padding:0;">
          ${recent.length ? `
            <table style="width:100%;font-size:0.82rem;">
              <thead><tr><th>Employee</th><th>Outlet</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                ${recent.map(o => `<tr>
                  <td>${o.employeeName}</td>
                  <td class="td-muted">${o.outlet}</td>
                  <td><strong>₹${o.totalAmount}</strong></td>
                  <td>${{'pending':'<span class="badge badge-pending">Pending</span>','dispatched':'<span class="badge badge-dispatched">Dispatched</span>','received':'<span class="badge badge-received">Received</span>'}[o.status]||''}</td>
                </tr>`).join('')}
              </tbody>
            </table>` : `<div class="empty-state" style="padding:30px;"><div class="empty-icon">📋</div><p>No orders yet</p></div>`}
        </div>
      </div>
      <div class="card">
        <div class="card-header">
          <h3>🏆 Top Ordered Items</h3>
          <button class="btn btn-ghost btn-sm" onclick="showPage('adm-analytics')">Full Analytics</button>
        </div>
        <div class="card-body">
          ${topProducts.length ? topProducts.map(([name, qty]) => `
            <div class="product-analytics-bar">
              <div class="bar-label">${name}</div>
              <div class="bar-track"><div class="bar-fill" style="width:${(qty/maxQty*100).toFixed(1)}%"></div></div>
              <div class="bar-val">${qty}</div>
            </div>`).join('') : '<p style="color:var(--text-muted);font-size:0.875rem;">No data yet</p>'}
        </div>
      </div>
    </div>`;

  const grid = container.querySelector('.dash-grid');
  if (window.innerWidth < 900) grid.style.gridTemplateColumns = '1fr';
}

// ===================================================
//  ADMIN – ALL ORDERS
// ===================================================
function renderAdminOrders (container) {
  const outlets = [...new Set(DB.orders().map(o => o.outlet))];
  container.innerHTML = `
    <div class="filter-bar">
      <div class="search-box" style="flex:1;">
        <span class="search-icon">🔍</span>
        <input type="text" id="adm-search" placeholder="Search by employee, outlet, order ID…" oninput="filterAdminOrders()">
      </div>
      <select class="form-control" id="adm-status-filter" onchange="filterAdminOrders()" style="max-width:150px;">
        <option value="">All Status</option>
        <option value="pending">Pending</option>
        <option value="dispatched">Dispatched</option>
        <option value="received">Received</option>
      </select>
      <select class="form-control" id="adm-outlet-filter" onchange="filterAdminOrders()" style="max-width:180px;">
        <option value="">All Outlets</option>
        ${outlets.map(out => `<option value="${out}">${out}</option>`).join('')}
      </select>
      <button class="btn btn-outline" onclick="exportOrdersCSV()">⬇ CSV</button>
      <button class="btn btn-outline" onclick="downloadOrdersJSON()">⬇ JSON</button>
    </div>
    <div id="adm-orders-container"></div>`;
  filterAdminOrders();
}

function filterAdminOrders () {
  const q      = (document.getElementById('adm-search')?.value || '').toLowerCase();
  const status = document.getElementById('adm-status-filter')?.value || '';
  const outlet = document.getElementById('adm-outlet-filter')?.value || '';
  const orders = DB.orders().filter(o => {
    const matchQ   = !q || o.id.toLowerCase().includes(q) || o.employeeName.toLowerCase().includes(q) || o.outlet.toLowerCase().includes(q);
    const matchSt  = !status || o.status === status;
    const matchOut = !outlet || o.outlet === outlet;
    return matchQ && matchSt && matchOut;
  });
  const el = document.getElementById('adm-orders-container');
  if (!el) return;
  if (!orders.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><h3>No orders found</h3><p>Try different filters.</p></div>`;
    return;
  }
  el.innerHTML = `
    <div style="font-size:0.875rem;color:var(--text-muted);margin-bottom:12px;">${orders.length} order(s) found</div>
    <div class="table-wrap"><table>
      <thead><tr><th>Order ID</th><th>Employee</th><th>Outlet</th><th>Items</th><th>Amount</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead>
      <tbody>
        ${orders.map(o => `
          <tr>
            <td><code style="font-size:0.75rem;background:var(--cream-2);padding:2px 6px;border-radius:4px;">${o.id}</code></td>
            <td><strong>${o.employeeName}</strong><br><span class="td-muted">${o.employeeNameMr||''}</span></td>
            <td class="td-muted">${o.outlet}</td>
            <td>${o.items.length} item(s)</td>
            <td><strong>₹${o.totalAmount}</strong></td>
            <td>${{'pending':'<span class="badge badge-pending">Pending</span>','dispatched':'<span class="badge badge-dispatched">Dispatched</span>','received':'<span class="badge badge-received">Received</span>'}[o.status]||''}</td>
            <td class="td-muted">${fmtDate(o.placedAt)}</td>
            <td style="white-space:nowrap;">
              <button class="btn btn-ghost btn-sm" onclick="openAdminOrderDetail('${o.id}')">👁 View</button>
              <button class="btn btn-outline btn-sm" onclick="openChallan('${o.id}')">🖨 Challan</button>
            </td>
          </tr>`).join('')}
      </tbody>
    </table></div>`;
}

function openAdminOrderDetail (orderId) {
  const order = DB.orders().find(o => o.id === orderId);
  if (!order) return;
  const itemRows = order.items.map(item =>
    `<tr>
      <td>${item.emoji||'🍞'} ${item.nameEn}</td>
      <td>${item.nameMr}</td>
      <td><strong>${item.qty}</strong></td>
      <td>₹${item.price}</td>
      <td><strong>₹${item.price*item.qty}</strong></td>
    </tr>`
  ).join('');
  const statusBadge = {'pending':'<span class="badge badge-pending">Pending</span>','dispatched':'<span class="badge badge-dispatched">Dispatched</span>','received':'<span class="badge badge-received">Received</span>'}[order.status]||'';
  openModal('adm-order-modal', `📦 Order Detail – ${order.id}`, `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
      <div style="background:var(--cream-2);border-radius:var(--radius-md);padding:14px;">
        <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:4px;">Employee</div>
        <div style="font-weight:700;">${order.employeeName}</div>
        <div style="font-size:0.8rem;color:var(--text-muted);">${order.outlet}</div>
      </div>
      <div style="background:var(--cream-2);border-radius:var(--radius-md);padding:14px;">
        <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:4px;">Status</div>
        ${statusBadge}
        <div style="font-size:0.78rem;color:var(--text-muted);margin-top:4px;">Placed: ${fmtDateTime(order.placedAt)}</div>
      </div>
      ${order.managerName ? `<div style="background:var(--cream-2);border-radius:var(--radius-md);padding:14px;">
        <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:4px;">Manager</div>
        <div style="font-weight:700;">${order.managerName}</div>
        <div style="font-size:0.78rem;color:var(--text-muted);">Dispatched: ${fmtDateTime(order.dispatchedAt)}</div>
      </div>` : ''}
      ${order.challanNumber ? `<div style="background:var(--cream-2);border-radius:var(--radius-md);padding:14px;">
        <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:4px;">Challan No</div>
        <div style="font-weight:700;">${order.challanNumber}</div>
      </div>` : ''}
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>Item (EN)</th><th>Item (MR)</th><th>Qty</th><th>Rate</th><th>Total</th></tr></thead>
      <tbody>${itemRows}</tbody>
      <tfoot><tr>
        <td colspan="4" style="padding:10px 16px;text-align:right;font-weight:700;">Grand Total</td>
        <td style="padding:10px 16px;font-weight:800;color:var(--primary-dark);font-size:1.1rem;">₹${order.totalAmount}</td>
      </tr></tfoot>
    </table></div>
    ${order.note ? `<div style="margin-top:12px;background:var(--warning-bg);border:1px solid #FDE68A;border-radius:var(--radius-md);padding:12px 16px;font-size:0.875rem;"><strong>📝 Note:</strong> ${order.note}</div>` : ''}
  `);
}

// ===================================================
//  ADMIN – ANALYTICS
// ===================================================
function renderAdminAnalytics (container) {
  const orders  = DB.orders();
  const qtyMap  = {};
  const amtMap  = {};
  orders.forEach(o => o.items.forEach(item => {
    qtyMap[item.nameEn] = (qtyMap[item.nameEn] || 0) + item.qty;
    amtMap[item.nameEn] = (amtMap[item.nameEn] || 0) + (item.price * item.qty);
  }));
  const sorted  = Object.entries(qtyMap).sort((a, b) => b[1] - a[1]);
  const maxQty  = sorted[0]?.[1] || 1;
  const outletMap = {};
  orders.forEach(o => { outletMap[o.outlet] = (outletMap[o.outlet]||0) + 1; });

  container.innerHTML = `
    <div style="display:flex;justify-content:flex-end;margin-bottom:16px;">
      <button class="btn btn-outline" onclick="exportOrdersCSV()">⬇ Export CSV</button>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;" class="analytics-grid">
      <div class="card">
        <div class="card-header"><h3>📊 Product Quantity Analysis</h3></div>
        <div class="card-body">
          ${sorted.length ? sorted.map(([name, qty]) => `
            <div class="product-analytics-bar">
              <div class="bar-label" title="${name}">${name}</div>
              <div class="bar-track"><div class="bar-fill" style="width:${(qty/maxQty*100).toFixed(1)}%"></div></div>
              <div class="bar-val">${qty}</div>
            </div>`).join('') : '<p style="color:var(--text-muted);">No data yet.</p>'}
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:20px;">
        <div class="card">
          <div class="card-header"><h3>🏪 Orders by Outlet</h3></div>
          <div class="card-body">
            ${Object.entries(outletMap).length ? Object.entries(outletMap).map(([out, cnt]) => `
              <div class="product-analytics-bar">
                <div class="bar-label">${out.replace('Outlet ','').replace(' –',':')}</div>
                <div class="bar-track"><div class="bar-fill" style="width:${(cnt/Math.max(...Object.values(outletMap))*100).toFixed(1)}%;background:linear-gradient(90deg,var(--brown),var(--brown-mid))"></div></div>
                <div class="bar-val">${cnt}</div>
              </div>`).join('') : '<p style="color:var(--text-muted);">No data yet.</p>'}
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h3>💰 Revenue by Product</h3></div>
          <div class="card-body">
            <div class="table-wrap"><table style="font-size:0.82rem;">
              <thead><tr><th>Product</th><th>Qty</th><th>Revenue</th></tr></thead>
              <tbody>
                ${sorted.map(([name, qty]) => `
                  <tr>
                    <td><strong>${name}</strong></td>
                    <td>${qty}</td>
                    <td><strong>₹${(amtMap[name]||0).toLocaleString('en-IN')}</strong></td>
                  </tr>`).join('') || '<tr><td colspan="3" style="text-align:center;padding:20px;color:var(--text-muted);">No data</td></tr>'}
              </tbody>
            </table></div>
          </div>
        </div>
      </div>
    </div>`;

  const grid = container.querySelector('.analytics-grid');
  if (window.innerWidth < 900) grid.style.gridTemplateColumns = '1fr';
}

// ===================================================
//  ADMIN – USERS
// ===================================================
function renderAdminUsers (container) {
  const users     = DB.users();
  const employees = users.filter(u => u.role === 'employee');
  const managers  = users.filter(u => u.role === 'manager');
  const admins    = users.filter(u => u.role === 'admin');

  container.innerHTML = `
    <div style="display:flex;justify-content:flex-end;margin-bottom:16px;">
      <button class="btn btn-primary" onclick="openAddUserModal()">+ Add User</button>
    </div>
    ${renderUserGroup('👥 Employees', employees)}
    ${renderUserGroup('🏭 Managers',  managers)}
    ${renderUserGroup('👑 Admin',     admins)}`;
}

function renderUserGroup (title, users) {
  return `
    <div class="section-divider"><span>${title}</span></div>
    <div class="user-list">
      ${users.map(u => `
        <div class="user-row">
          <div class="user-avatar">${u.name.split(' ').map(w=>w[0]).join('').substr(0,2).toUpperCase()}</div>
          <div class="user-detail">
            <div class="uname">${u.name} <span style="font-size:0.78rem;color:var(--text-muted);">(${u.nameMr})</span></div>
            <div class="uinfo">@${u.username} • ${u.outlet}</div>
          </div>
          <span class="user-role-badge role-${u.role}">${u.role}</span>
          ${u.role !== 'admin' ? `<button class="btn btn-ghost btn-sm" onclick="deleteUser('${u.id}')">🗑</button>` : ''}
        </div>`).join('') || '<p style="color:var(--text-muted);font-size:0.875rem;padding:12px;">No users in this group.</p>'}
    </div>`;
}

function openAddUserModal () {
  openModal('add-user-modal', '➕ Add New User', `
    <div class="form-group"><label>Full Name (English)</label><input type="text" class="form-control" id="new-name" placeholder="e.g. Rahul Sharma"></div>
    <div class="form-group"><label>Full Name (Marathi)</label><input type="text" class="form-control" id="new-name-mr" placeholder="e.g. राहुल शर्मा"></div>
    <div class="form-group"><label>Role</label><select class="form-control" id="new-role"><option value="employee">Employee</option><option value="manager">Manager</option></select></div>
    <div class="form-group"><label>Outlet / Location</label><input type="text" class="form-control" id="new-outlet" placeholder="e.g. Outlet 6 – Baner"></div>
    <div class="form-group"><label>Username</label><input type="text" class="form-control" id="new-username" placeholder="e.g. emp6"></div>
    <div class="form-group"><label>Password</label><input type="password" class="form-control" id="new-password" placeholder="Set a password"></div>
  `, () => saveNewUser());
}

function saveNewUser () {
  const name     = document.getElementById('new-name')?.value.trim();
  const nameMr   = document.getElementById('new-name-mr')?.value.trim();
  const role     = document.getElementById('new-role')?.value;
  const outlet   = document.getElementById('new-outlet')?.value.trim();
  const username = document.getElementById('new-username')?.value.trim();
  const password = document.getElementById('new-password')?.value;

  if (!name || !username || !password || !outlet) { showToast('Missing Fields', 'Please fill all required fields.', 'error'); return; }
  const users = DB.users();
  if (users.find(u => u.username === username)) { showToast('Username taken', 'Please choose a different username.', 'error'); return; }
  users.push({ id: genId('USR'), name, nameMr: nameMr || name, role, outlet, username, password });
  DB.saveUsers(users);
  closeModal();
  showToast('User Added ✅', `${name} added as ${role}.`, 'success');
  showPage('adm-users');
}

function deleteUser (userId) {
  if (!confirm('Are you sure you want to delete this user?')) return;
  DB.saveUsers(DB.users().filter(u => u.id !== userId));
  showToast('User Deleted', 'User removed.', 'info');
  showPage('adm-users');
}

// ===================================================
//  ADMIN – PRODUCTS
// ===================================================
function renderAdminProducts (container) {
  const products   = DB.products();
  const categories = [...new Set(products.map(p => p.category))];

  container.innerHTML = `
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-bottom:16px;flex-wrap:wrap;">
      <div class="search-box" style="max-width:260px;">
        <span class="search-icon">🔍</span>
        <input type="text" id="prod-search" placeholder="Search products…" oninput="filterAdminProducts()">
      </div>
      <select class="form-control" id="prod-cat-filter" onchange="filterAdminProducts()" style="max-width:140px;">
        <option value="">All Categories</option>
        ${categories.map(c => `<option value="${c}">${c}</option>`).join('')}
      </select>
      <button class="btn btn-primary" onclick="openAddProductModal()">+ Add Product</button>
    </div>
    <div id="prod-list-container"></div>`;
  filterAdminProducts();
}

function filterAdminProducts () {
  const q   = (document.getElementById('prod-search')?.value || '').toLowerCase();
  const cat = document.getElementById('prod-cat-filter')?.value || '';
  const products = DB.products().filter(p =>
    (!q || p.nameEn.toLowerCase().includes(q) || p.nameMr.includes(q)) &&
    (!cat || p.category === cat)
  );
  const el = document.getElementById('prod-list-container');
  if (!el) return;
  if (!products.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">🍞</div><h3>No products found</h3></div>`;
    return;
  }
  el.innerHTML = `<div class="table-wrap"><table>
    <thead><tr><th>Emoji</th><th>Name (EN)</th><th>Name (MR)</th><th>Category</th><th>Price</th><th>Unit</th><th>Actions</th></tr></thead>
    <tbody>
      ${products.map(p => `
        <tr>
          <td style="font-size:1.5rem;">${p.emoji}</td>
          <td><strong>${p.nameEn}</strong></td>
          <td>${p.nameMr}</td>
          <td><span class="badge" style="background:var(--cream-2);color:var(--brown);border:1px solid var(--border);">${p.category}</span></td>
          <td><strong>₹${p.price}</strong></td>
          <td>${p.unit}</td>
          <td>
            <button class="btn btn-ghost btn-sm" onclick="openEditProductModal('${p.id}')">✏ Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteProduct('${p.id}')">🗑</button>
          </td>
        </tr>`).join('')}
    </tbody>
  </table></div>`;
}

function openAddProductModal  () { openModal('add-prod-modal',  '➕ Add New Product', productFormHTML(),    () => saveNewProduct()); }
function openEditProductModal (pid) {
  const p = DB.products().find(x => x.id === pid);
  if (!p) return;
  openModal('edit-prod-modal', '✏ Edit Product', productFormHTML(p), () => saveEditProduct(pid));
}

function productFormHTML (p = {}) {
  return `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
      <div class="form-group"><label>Name (English)</label><input type="text" class="form-control" id="pf-name-en" value="${p.nameEn||''}" placeholder="e.g. Bread Loaf"></div>
      <div class="form-group"><label>Name (Marathi)</label><input type="text" class="form-control" id="pf-name-mr" value="${p.nameMr||''}" placeholder="e.g. ब्रेड लोफ"></div>
      <div class="form-group"><label>Category</label><input type="text" class="form-control" id="pf-category" value="${p.category||''}" placeholder="e.g. Bread, Snacks, Cake"></div>
      <div class="form-group"><label>Price (₹)</label><input type="number" class="form-control" id="pf-price" value="${p.price||''}" placeholder="e.g. 30"></div>
      <div class="form-group"><label>Unit</label><input type="text" class="form-control" id="pf-unit" value="${p.unit||'Piece'}" placeholder="Piece, Pack, etc."></div>
      <div class="form-group"><label>Emoji</label><input type="text" class="form-control" id="pf-emoji" value="${p.emoji||'🍞'}" placeholder="🍞"></div>
    </div>`;
}

function saveNewProduct () {
  const nameEn   = document.getElementById('pf-name-en')?.value.trim();
  const nameMr   = document.getElementById('pf-name-mr')?.value.trim();
  const category = document.getElementById('pf-category')?.value.trim();
  const price    = parseFloat(document.getElementById('pf-price')?.value);
  const unit     = document.getElementById('pf-unit')?.value.trim()  || 'Piece';
  const emoji    = document.getElementById('pf-emoji')?.value.trim() || '🍞';
  if (!nameEn || !nameMr || !category || isNaN(price)) { showToast('Missing Fields', 'Please fill all required fields.', 'error'); return; }
  const products = DB.products();
  products.push({ id: genId('PRD'), nameEn, nameMr, category, price, unit, emoji });
  DB.saveProducts(products);
  closeModal();
  showToast('Product Added ✅', `${nameEn} has been added.`, 'success');
  showPage('adm-products');
}

function saveEditProduct (pid) {
  const nameEn   = document.getElementById('pf-name-en')?.value.trim();
  const nameMr   = document.getElementById('pf-name-mr')?.value.trim();
  const category = document.getElementById('pf-category')?.value.trim();
  const price    = parseFloat(document.getElementById('pf-price')?.value);
  const unit     = document.getElementById('pf-unit')?.value.trim()  || 'Piece';
  const emoji    = document.getElementById('pf-emoji')?.value.trim() || '🍞';
  if (!nameEn || !nameMr || !category || isNaN(price)) { showToast('Missing Fields', 'Please fill all required fields.', 'error'); return; }
  const products = DB.products();
  const idx = products.findIndex(p => p.id === pid);
  if (idx >= 0) products[idx] = { ...products[idx], nameEn, nameMr, category, price, unit, emoji };
  DB.saveProducts(products);
  closeModal();
  showToast('Product Updated ✅', `${nameEn} has been updated.`, 'success');
  showPage('adm-products');
}

function deleteProduct (pid) {
  if (!confirm('Delete this product?')) return;
  DB.saveProducts(DB.products().filter(p => p.id !== pid));
  showToast('Product Deleted', 'Product removed.', 'info');
  showPage('adm-products');
}

// ===================================================
//  EXPORT / DOWNLOAD (Option B – always available)
// ===================================================
function exportToCSV (orders, filename) {
  if (!orders.length) { showToast('No Data', 'No orders to export.', 'warning'); return; }
  const rows = [['Order ID','Employee','Employee (MR)','Outlet','Items','Total Amount','Status','Placed At','Dispatched At','Received At','Manager','Challan No','Note']];
  orders.forEach(o => rows.push([
    o.id, o.employeeName, o.employeeNameMr||'', o.outlet,
    o.items.map(i => `${i.nameEn}(${i.qty})`).join('; '),
    o.totalAmount, o.status,
    fmtDateTime(o.placedAt), fmtDateTime(o.dispatchedAt), fmtDateTime(o.receivedAt),
    o.managerName||'', o.challanNumber||'', o.note||''
  ]));
  const csv  = rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  triggerDownload(csv, `${filename}_${datestamp()}.csv`, 'text/csv;charset=utf-8;');
  showToast('Exported! ⬇', 'CSV downloaded successfully.', 'success');
}

function exportOrdersCSV () { exportToCSV(DB.orders(), 'Pariwar_Orders'); }

function downloadOrdersJSON () {
  const orders = DB.orders();
  if (!orders.length) { showToast('No Data', 'No orders to export.', 'warning'); return; }
  const json = JSON.stringify(orders, null, 2);
  triggerDownload(json, `Pariwar_Orders_${datestamp()}.json`, 'application/json');
  showToast('Downloaded! ⬇', 'Orders JSON downloaded.', 'success');
}

function triggerDownload (content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}

function datestamp () {
  return new Date().toLocaleDateString('en-IN').replace(/\//g, '-');
}

// ===================================================
//  MODAL SYSTEM
// ===================================================
function openModal (id, title, bodyHTML, onSave = null) {
  closeModal();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id        = 'modal-overlay';
  overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
  overlay.innerHTML = `
    <div class="modal modal-lg">
      <div class="modal-header">
        <h3>${title}</h3>
        <button class="modal-close" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">${bodyHTML}</div>
      ${onSave ? `<div class="modal-footer">
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="currentModalSave()">Save</button>
      </div>` : ''}
    </div>`;
  document.body.appendChild(overlay);
  window._currentModalSave = onSave;
}

function currentModalSave () { if (window._currentModalSave) window._currentModalSave(); }
function closeModal () {
  const el = document.getElementById('modal-overlay');
  if (el) el.remove();
  window._currentModalSave = null;
}

// ===================================================
//  TOAST SYSTEM
// ===================================================
function showToast (title, msg, type = 'info') {
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id        = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type]||'ℹ️'}</span>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      <div class="toast-msg">${msg}</div>
    </div>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'slideInRight 0.3s reverse both';
    setTimeout(() => toast.remove(), 300);
  }, 3800);
}

// ===================================================
//  ANIMATIONS
// ===================================================
function shakeElement (el) {
  if (!el) return;
  el.style.animation = 'none';
  el.offsetHeight;
  el.style.animation = 'shake 0.4s ease';
  setTimeout(() => el.style.animation = '', 400);
}

function confettiEffect () {
  const colors = ['#F97316','#FBBF24','#22C55E','#3B82F6','#A855F7','#EF4444'];
  for (let i = 0; i < 50; i++) {
    const conf = document.createElement('div');
    conf.style.cssText = `
      position:fixed;top:-10px;
      left:${Math.random()*100}vw;
      width:${6+Math.random()*8}px;height:${6+Math.random()*8}px;
      background:${colors[Math.floor(Math.random()*colors.length)]};
      border-radius:${Math.random()>0.5?'50%':'2px'};
      z-index:9999;pointer-events:none;
      animation:confettiFall ${1.5+Math.random()*1.5}s ease forwards;
      animation-delay:${Math.random()*0.5}s;`;
    document.body.appendChild(conf);
    setTimeout(() => conf.remove(), 3500);
  }
}

(function injectKeyframes () {
  if (document.getElementById('extra-keyframes')) return;
  const style = document.createElement('style');
  style.id = 'extra-keyframes';
  style.textContent = `
    @keyframes confettiFall { to { transform:translateY(105vh) rotate(720deg); opacity:0; } }
    @keyframes shake {
      0%,100%{transform:translateX(0);}
      20%{transform:translateX(-8px);}
      40%{transform:translateX(8px);}
      60%{transform:translateX(-5px);}
      80%{transform:translateX(5px);}
    }
  `;
  document.head.appendChild(style);
})();

// ===================================================
//  MOBILE SIDEBAR
// ===================================================
function toggleSidebar () {
  document.querySelector('.sidebar').classList.toggle('open');
  document.getElementById('sidebar-overlay').classList.toggle('open');
}

// ===================================================
//  INIT
// ===================================================
document.addEventListener('DOMContentLoaded', async () => {
  // Initialize DB (detect server, load data)
  await DB.init();

  // Enter key for login
  document.getElementById('login-password').addEventListener('keydown', e => {
    if (e.key === 'Enter') doLogin();
  });

  // Live clock
  updateClock();
  setInterval(updateClock, 60000);

  // Mobile sidebar overlay
  document.getElementById('sidebar-overlay').addEventListener('click', toggleSidebar);
});
