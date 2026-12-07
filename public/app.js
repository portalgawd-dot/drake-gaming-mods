const state = {
  catalog: { services: [], diamonds: [], config: {} },
  cart: JSON.parse(localStorage.getItem('drake_cart') || '[]'),
  token: localStorage.getItem('drake_token') || null,
  user: null,
  pendingEmail: '',
  pendingProvider: 'email'
};

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 2600);
}

function formatINR(n) {
  return '₹' + Number(n).toLocaleString('en-IN');
}

function saveCart() {
  localStorage.setItem('drake_cart', JSON.stringify(state.cart));
  renderCart();
}

function addToCart(item) {
  const existing = state.cart.find((c) => c.id === item.id);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({ ...item, qty: 1 });
  }
  saveCart();
  showToast(`${item.name} (${item.duration}) added to cart`);
  if (state.token) {
    api('/api/activity', {
      method: 'POST',
      body: JSON.stringify({ action: 'add_to_cart', itemName: `${item.name} (${item.duration})` })
    }).catch(() => {});
  }
}

function removeFromCart(id) {
  const removed = state.cart.find((c) => c.id === id);
  state.cart = state.cart.filter((c) => c.id !== id);
  saveCart();
  if (state.token && removed) {
    api('/api/activity', {
      method: 'POST',
      body: JSON.stringify({ action: 'remove_from_cart', itemName: `${removed.name} (${removed.duration})` })
    }).catch(() => {});
  }
}

function getCardGlowClass(item, catId = '') {
  const text = `${catId} ${item.name}`.toLowerCase();
  if (text.includes('diamond') || text.includes('gem')) return 'card-gems';
  if (text.includes('protection') || text.includes('anti')) return 'card-shield';
  if (text.includes('bot') || text.includes('script')) return 'card-bots';
  return '';
}

function getCardIconSvg(glowClass) {
  if (glowClass === 'card-gems') {
    return `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" opacity="0.7"><polygon points="6 3 18 3 22 9 12 21 2 9 6 3"/></svg>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="6 3 18 3 22 9 12 21 2 9 6 3"/><line x1="2" y1="9" x2="22" y2="9"/></svg>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" opacity="0.7"><polygon points="6 3 18 3 22 9 12 21 2 9 6 3"/></svg>
    `;
  }
  if (glowClass === 'card-shield') {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
  }
  if (glowClass === 'card-bots') {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="8" width="18" height="12" rx="2"/><circle cx="9" cy="14" r="1.5"/><circle cx="15" cy="14" r="1.5"/><line x1="12" y1="2" x2="12" y2="8"/></svg>`;
  }
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;
}

function renderCards(items, containerId, catId = '') {
  const el = $(containerId);
  el.innerHTML = items
    .map((item) => {
      const glowClass = getCardGlowClass(item, catId);
      return `
      <article class="card ${glowClass}">
        <div>
          <div class="card-top-row">
            <span class="card-code" style="margin-bottom:0">${item.code}</span>
            <span class="card-icon">${getCardIconSvg(glowClass)}</span>
          </div>
          <h3 class="card-title">${item.name}</h3>
          <p class="card-desc">${item.description}</p>
        </div>
        <div>
          <div class="card-price-row">
            <span class="card-price">${formatINR(item.price)}</span>
            <span class="card-duration">/ ${item.duration}</span>
          </div>
          <button class="add-btn" data-id="${item.id}" type="button">+ ADD TO CART</button>
        </div>
      </article>
    `;
    })
    .join('');

  el.querySelectorAll('.add-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const found = items.find((i) => i.id === btn.dataset.id);
      if (found) addToCart(found);
    });
  });
}

function renderCart() {
  const count = state.cart.reduce((s, i) => s + i.qty, 0);
  $('cartCount').textContent = count;

  const total = state.cart.reduce((s, i) => s + i.price * i.qty, 0);
  $('cartTotal').textContent = formatINR(total);

  if (state.cart.length === 0) {
    $('cartItems').innerHTML = '<p class="card-desc">Your cart is empty.</p>';
    return;
  }

  $('cartItems').innerHTML = state.cart
    .map(
      (item) => `
      <div class="cart-item">
        <div>
          <div class="cart-item-title">${item.name} × ${item.qty}</div>
          <div class="cart-item-sub">${item.duration} — ${formatINR(item.price * item.qty)}</div>
        </div>
        <button class="remove-btn" data-remove="${item.id}" type="button">Remove</button>
      </div>
    `
    )
    .join('');

  $('cartItems')
    .querySelectorAll('[data-remove]')
    .forEach((btn) => btn.addEventListener('click', () => removeFromCart(btn.dataset.remove)));
}

function updateAuthUI() {
  if (state.user) {
    $('authBtn').textContent = `@${state.user.username} (Logout)`;
    $('notifBtn').classList.remove('hidden');
    $('ordersBtn').classList.remove('hidden');
    $('adminBtn').classList.toggle('hidden', state.user.role !== 'admin');
    $('authGate').classList.add('hidden');
    $('protectedContent').classList.remove('hidden');
  } else {
    $('authBtn').textContent = 'Sign in';
    $('notifBtn').classList.add('hidden');
    $('ordersBtn').classList.add('hidden');
    $('adminBtn').classList.add('hidden');
    $('authGate').classList.remove('hidden');
    $('protectedContent').classList.add('hidden');
  }
}

async function api(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(url, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function checkout(channel) {
  if (state.cart.length === 0) {
    showToast('Add a service to your cart first.');
    return;
  }
  if (!state.user) {
    $('cartDrawer').classList.add('hidden');
    $('authModal').classList.remove('hidden');
    showToast('Please sign in or create an account to buy.');
    return;
  }

  try {
    const { order } = await api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({ items: state.cart, channel })
    });

    const lines = order.items
      .map((i) => `• ${i.name} (${i.duration}) x${i.qty} = ${formatINR(i.price * i.qty)}`)
      .join('\n');

    const msg =
      `*DRAKE GAMING MODS - NEW ORDER*\n` +
      `Order ID: ${order.orderId}\n` +
      `Username: @${order.username}\n` +
      `Email: ${order.email}\n\n` +
      `*Items:*\n${lines}\n\n` +
      `*Total:* ${formatINR(order.total)}`;

    const encoded = encodeURIComponent(msg);
    if (channel === 'whatsapp') {
      const wa = state.catalog.config.whatsappNumber || '919122995312';
      window.open(`https://wa.me/${wa}?text=${encoded}`, '_blank');
    } else {
      const tg = state.catalog.config.telegramUsername || 'shubhadii';
      await navigator.clipboard?.writeText(msg).catch(() => {});
      window.open(`https://t.me/${tg}?text=${encoded}`, '_blank');
      showToast('Order copied & opening Telegram @' + tg);
    }

    state.cart = [];
    saveCart();
    $('cartDrawer').classList.add('hidden');
  } catch (err) {
    showToast(err.message);
  }
}

function bindEvents() {
  $('cartBtn').addEventListener('click', () => $('cartDrawer').classList.remove('hidden'));
  $('gateLoginBtn').addEventListener('click', () => $('authModal').classList.remove('hidden'));
  $('authBtn').addEventListener('click', async () => {
    if (state.user) {
      await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
      state.token = null;
      state.user = null;
      localStorage.removeItem('drake_token');
      updateAuthUI();
      showToast('Logged out');
    } else {
      $('authModal').classList.remove('hidden');
    }
  });

  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => {
      const target = el.dataset.close;
      if (target === 'cart') $('cartDrawer').classList.add('hidden');
      if (target === 'auth') $('authModal').classList.add('hidden');
      if (target === 'orders') $('ordersModal').classList.add('hidden');
      if (target === 'notif') $('notifModal').classList.add('hidden');
      if (target === 'admin') $('adminModal').classList.add('hidden');
    });
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const isLogin = btn.dataset.tab === 'login';
      $('loginForm').classList.toggle('hidden', !isLogin);
      $('signupFlow').classList.toggle('hidden', isLogin);
      $('authStatus').textContent = '';
    });
  });

  $('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          username: $('loginUsername').value,
          password: $('loginPassword').value
        })
      });
      state.token = data.token;
      state.user = data.user;
      localStorage.setItem('drake_token', data.token);
      updateAuthUI();
      $('authModal').classList.add('hidden');
      showToast(`Welcome back, @${data.user.username}`);
    } catch (err) {
      $('authStatus').textContent = err.message;
    }
  });

  $('googleBtn').addEventListener('click', async () => {
    const email = prompt('Enter your Google email address:');
    if (!email) return;
    try {
      const data = await api('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ email })
      });
      if (!data.needsSetup) {
        state.token = data.token;
        state.user = data.user;
        localStorage.setItem('drake_token', data.token);
        updateAuthUI();
        $('authModal').classList.add('hidden');
        showToast(`Signed in as @${data.user.username}`);
      } else {
        state.pendingEmail = data.email;
        state.pendingProvider = 'google';
        $('emailStep').classList.add('hidden');
        $('otpStep').classList.add('hidden');
        $('setupStep').classList.remove('hidden');
        $('authStatus').textContent = `Google verified (${data.email}). Set your permanent username & password.`;
      }
    } catch (err) {
      $('authStatus').textContent = err.message;
    }
  });

  $('sendOtpBtn').addEventListener('click', async () => {
    const email = $('signupEmail').value.trim();
    try {
      const data = await api('/api/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify({ email })
      });
      state.pendingEmail = email;
      state.pendingProvider = 'email';
      $('otpStep').classList.remove('hidden');
      $('authStatus').textContent = `OTP sent! (Local test code: ${data.devOtp})`;
    } catch (err) {
      $('authStatus').textContent = err.message;
    }
  });

  $('verifyOtpBtn').addEventListener('click', async () => {
    try {
      await api('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: state.pendingEmail,
          otp: $('signupOtp').value.trim()
        })
      });
      $('emailStep').classList.add('hidden');
      $('otpStep').classList.add('hidden');
      $('setupStep').classList.remove('hidden');
      $('authStatus').textContent = 'Email verified! Now create your permanent username & password.';
    } catch (err) {
      $('authStatus').textContent = err.message;
    }
  });

  $('setupStep').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: state.pendingEmail,
          username: $('setupUsername').value,
          password: $('setupPassword').value,
          provider: state.pendingProvider
        })
      });
      state.token = data.token;
      state.user = data.user;
      localStorage.setItem('drake_token', data.token);
      updateAuthUI();
      $('authModal').classList.add('hidden');
      showToast(`Account created: @${data.user.username}`);
    } catch (err) {
      $('authStatus').textContent = err.message;
    }
  });

  $('buyWaBtn').addEventListener('click', () => checkout('whatsapp'));
  $('buyTgBtn').addEventListener('click', () => checkout('telegram'));

  async function loadAdminPanel() {
    try {
      const data = await api('/api/admin/overview');
      const renderAdminList = (items, category) =>
        items.length === 0
          ? '<div class="card-desc" style="margin-bottom:0">No items yet.</div>'
          : items
              .map(
                (i) => `
                <div class="admin-row">
                  <div><strong>${i.name}</strong> (${i.duration})</div>
                  <div class="admin-row-actions">
                    <input class="mini-input" type="number" id="price-${i.id}" value="${i.price}" />
                    <button class="mini-btn" data-save="${category}:${i.id}" type="button">Save ₹</button>
                    <button class="mini-btn" data-del="${category}:${i.id}" type="button">Remove</button>
                  </div>
                </div>`
              )
              .join('');

      const catOptions = data.categories
        .map((c) => `<option value="${c.id}">${c.title} ${c.outlineWord}</option>`)
        .join('');

      const catBoxes = data.categories
        .map(
          (c) => `
          <div class="admin-box">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <h4 style="margin-bottom:0">${c.eyebrow} (${c.items.length})</h4>
              <button class="mini-btn" data-del-cat="${c.id}" type="button">Delete List</button>
            </div>
            ${renderAdminList(c.items, c.id)}
          </div>`
        )
        .join('');

      $('adminContent').innerHTML = `
        <div class="admin-box">
          <h4>CREATE NEW SERVICE LIST (e.g. bots., scripts.)</h4>
          <div class="admin-form-grid">
            <input id="catTitle" value="Featured" placeholder="Title (e.g. Featured)" />
            <input id="catOutline" placeholder="List Name (e.g. bots.)" />
            <input id="catNote" placeholder="Short description" />
          </div>
          <button id="addCatBtn" class="btn-outline-full" type="button">+ Create New List</button>
        </div>

        <div class="admin-box">
          <h4>ADD NEW ITEM TO A LIST</h4>
          <div class="admin-form-grid">
            <select id="newCat">${catOptions}</select>
            <input id="newName" placeholder="Name (e.g. WhatsApp Bot)" />
            <input id="newDuration" placeholder="Duration (e.g. 1 Month)" />
            <input id="newPrice" type="number" placeholder="Price (₹)" />
          </div>
          <button id="addCatalogBtn" class="btn-white-full" type="button">+ Add Item</button>
        </div>

        ${catBoxes}

        <div class="admin-box">
          <h4>REGISTERED USERS (${data.users.length})</h4>
          ${data.users.map((u) => `<div>@${u.username} — ${u.email} (${u.role})</div>`).join('')}
        </div>

        <div class="admin-box">
          <h4>ORDERS & CONFIRMATION (${data.orders.length})</h4>
          ${
            data.orders.length === 0
              ? '<div>No orders yet.</div>'
              : data.orders
                  .map(
                    (o) => `
                    <div class="admin-row">
                      <div>
                        <strong>${o.orderId}</strong> | @${o.username} | ${formatINR(o.total)} via ${o.channel.toUpperCase()}
                        <div class="cart-item-sub">${new Date(o.createdAt).toLocaleString()}</div>
                      </div>
                      <div class="admin-row-actions">
                        ${
                          o.status === 'confirmed'
                            ? '<span class="status-pill status-confirmed">Confirmed ✓</span>'
                            : o.status === 'cancelled'
                            ? '<span class="status-pill status-cancelled">Cancelled</span>'
                            : `<button class="mini-btn" data-confirm="${o.orderId}" type="button">Confirm Order</button>
                               <button class="mini-btn" data-admin-cancel="${o.orderId}" type="button">Cancel</button>`
                        }
                      </div>
                    </div>`
                  )
                  .join('')
          }
        </div>

        <div class="admin-box">
          <h4>LIFETIME NOTIFICATIONS & CART ACTIVITY (${(data.notifications || []).length})</h4>
          ${
            (data.notifications || []).length === 0
              ? '<div>No activity yet.</div>'
              : data.notifications
                  .slice(0, 50)
                  .map(
                    (n) =>
                      `<div style="margin-bottom:6px;font-size:12px;">${n.message} <span class="cart-item-sub">(${new Date(n.createdAt).toLocaleString()})</span></div>`
                  )
                  .join('')
          }
        </div>
      `;

      $('addCatBtn').addEventListener('click', async () => {
        try {
          await api('/api/admin/categories', {
            method: 'POST',
            body: JSON.stringify({
              title: $('catTitle').value,
              outlineWord: $('catOutline').value,
              note: $('catNote').value
            })
          });
          showToast('New list created!');
          await refreshCatalog();
          await loadAdminPanel();
        } catch (err) {
          showToast(err.message);
        }
      });

      $('adminContent').querySelectorAll('[data-del-cat]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await api(`/api/admin/categories/${btn.dataset.delCat}`, { method: 'DELETE' });
          showToast('List deleted!');
          await refreshCatalog();
          await loadAdminPanel();
        });
      });

      $('addCatalogBtn').addEventListener('click', async () => {
        try {
          await api('/api/admin/catalog', {
            method: 'POST',
            body: JSON.stringify({
              category: $('newCat').value,
              name: $('newName').value,
              duration: $('newDuration').value,
              price: Number($('newPrice').value)
            })
          });
          showToast('Item added!');
          await refreshCatalog();
          await loadAdminPanel();
        } catch (err) {
          showToast(err.message);
        }
      });

      $('adminContent').querySelectorAll('[data-save]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const [cat, id] = btn.dataset.save.split(':');
          const price = Number($(`price-${id}`).value);
          await api(`/api/admin/catalog/${cat}/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ price })
          });
          showToast('Price updated!');
          await refreshCatalog();
        });
      });

      $('adminContent').querySelectorAll('[data-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const [cat, id] = btn.dataset.del.split(':');
          await api(`/api/admin/catalog/${cat}/${id}`, { method: 'DELETE' });
          showToast('Item removed!');
          await refreshCatalog();
          await loadAdminPanel();
        });
      });

      $('adminContent').querySelectorAll('[data-confirm]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await api(`/api/admin/orders/${btn.dataset.confirm}/confirm`, { method: 'PUT' });
          showToast(`Order ${btn.dataset.confirm} confirmed!`);
          await loadAdminPanel();
        });
      });

      $('adminContent').querySelectorAll('[data-admin-cancel]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await api(`/api/orders/${btn.dataset.adminCancel}/cancel`, { method: 'PUT' });
          showToast(`Order ${btn.dataset.adminCancel} cancelled.`);
          await loadAdminPanel();
        });
      });
    } catch (err) {
      $('adminContent').textContent = err.message;
    }
  }

  async function loadMyOrders() {
    $('ordersModal').classList.remove('hidden');
    try {
      const { orders } = await api('/api/orders/my');
      $('ordersContent').innerHTML =
        orders.length === 0
          ? '<div class="admin-box">No orders placed yet.</div>'
          : orders
              .map(
                (o) => `
                <div class="admin-box">
                  <div class="admin-row" style="border:none;padding:0;">
                    <div>
                      <strong>${o.orderId}</strong> — ${formatINR(o.total)} (${o.channel.toUpperCase()})
                      <div class="cart-item-sub">${new Date(o.createdAt).toLocaleString()}</div>
                    </div>
                    <div class="admin-row-actions">
                      ${
                        o.status === 'confirmed'
                          ? '<span class="status-pill status-confirmed">Confirmed ✓</span>'
                          : o.status === 'cancelled'
                          ? '<span class="status-pill status-cancelled">Cancelled</span>'
                          : `<span class="status-pill"><span class="spinner"></span> Pending</span>
                             <button class="mini-btn" data-user-cancel="${o.orderId}" type="button">Cancel</button>`
                      }
                    </div>
                  </div>
                </div>`
              )
              .join('');

      $('ordersContent').querySelectorAll('[data-user-cancel]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await api(`/api/orders/${btn.dataset.userCancel}/cancel`, { method: 'PUT' });
          showToast(`Order ${btn.dataset.userCancel} cancelled.`);
          await loadMyOrders();
        });
      });
    } catch (err) {
      $('ordersContent').textContent = err.message;
    }
  }

  $('ordersBtn').addEventListener('click', loadMyOrders);

  $('notifBtn').addEventListener('click', async () => {
    if (state.user?.role === 'admin') {
      $('notifModal').classList.remove('hidden');
      try {
        const data = await api('/api/admin/overview');
        const notifs = data.notifications || [];
        $('notifContent').innerHTML =
          notifs.length === 0
            ? '<div class="admin-box">No notifications yet.</div>'
            : `<div class="admin-box">
                <h4>LIFETIME NOTIFICATIONS (${notifs.length})</h4>
                ${notifs
                  .slice(0, 60)
                  .map(
                    (n) =>
                      `<div style="margin-bottom:8px;font-size:12px;">${n.message} <span class="cart-item-sub">(${new Date(n.createdAt).toLocaleString()})</span></div>`
                  )
                  .join('')}
              </div>`;
      } catch (err) {
        $('notifContent').textContent = err.message;
      }
    } else {
      await loadMyOrders();
    }
  });

  $('adminBtn').addEventListener('click', async () => {
    $('adminModal').classList.remove('hidden');
    await loadAdminPanel();
  });
}

async function refreshCatalog() {
  const catalog = await api('/api/catalog');
  state.catalog = catalog;
  const container = $('catalogSections');
  container.innerHTML = (catalog.categories || [])
    .map(
      (cat) => `
      <section id="${cat.id}" class="section">
        <div class="section-header">
          <div>
            <p class="eyebrow">${cat.eyebrow}</p>
            <h2 class="section-title">${cat.title} <span class="outline-text">${cat.outlineWord}</span></h2>
          </div>
          <p class="section-note">${cat.note}</p>
        </div>
        <div id="grid-${cat.id}" class="cards-grid"></div>
      </section>
    `
    )
    .join('');

  (catalog.categories || []).forEach((cat) => {
    renderCards(cat.items, `grid-${cat.id}`, cat.id);
  });
  $('supportEmailText').textContent = catalog.config.supportEmail;
}

async function init() {
  bindEvents();
  renderCart();
  await refreshCatalog();

  if (state.token) {
    try {
      const { user } = await api('/api/auth/me');
      state.user = user;
    } catch {
      state.token = null;
      localStorage.removeItem('drake_token');
    }
  }
  updateAuthUI();

  let lastNotifCount = 0;
  setInterval(async () => {
    if (state.user?.role !== 'admin') return;
    try {
      const data = await api('/api/admin/overview');
      const pendingCount = (data.orders || []).filter((o) => o.status === 'pending').length;
      const badge = $('notifBadge');
      badge.textContent = pendingCount;
      badge.classList.toggle('hidden', pendingCount === 0);

      const totalNotifs = (data.notifications || []).length;
      if (lastNotifCount > 0 && totalNotifs > lastNotifCount) {
        showToast(data.notifications[0].message);
      }
      lastNotifCount = totalNotifCount;
    } catch {}
  }, 5000);
}

init();
