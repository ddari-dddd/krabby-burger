const products = Array.from(document.querySelectorAll('.food-item')).map(card => ({
  id: card.dataset.id,
  name: card.dataset.name,
  price: Number(card.dataset.price),
  category: card.dataset.category
}));

let cart = [];
let accountMode = 'login';
let currentUser = JSON.parse(localStorage.getItem('krabbyCurrentUser') || 'null');
const money = value => Number(value).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function renderMenu(filter = 'all') {
  document.querySelectorAll('.food-item').forEach(card => {
    card.hidden = filter !== 'all' && card.dataset.category !== filter;
  });
}

function addToCart(productId) {
  const product = products.find(item => item.id === productId);
  const existing = cart.find(item => item.id === productId);
  if (existing) existing.quantity++;
  else cart.push({ ...product, quantity: 1 });
  displayCart();
  showToast(`${product.name} added to your order.`);
}

function changeQuantity(productId, amount) {
  const item = cart.find(product => product.id === productId);
  if (!item) return;
  item.quantity += amount;
  if (item.quantity <= 0) cart = cart.filter(product => product.id !== productId);
  displayCart();
}

function removeItem(productId) {
  cart = cart.filter(item => item.id !== productId);
  displayCart();
}

function displayCart() {
  const cartItems = document.getElementById('cartItems');
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (cart.length === 0) cartItems.innerHTML = '<p class="empty-cart">Your order is currently empty.</p>';
  else cartItems.innerHTML = cart.map(item => `
    <div class="cart-item"><div class="cart-item-name"><strong>${item.name}</strong><small>₱${money(item.price)} each</small></div>
    <div class="quantity-control"><button onclick="changeQuantity('${item.id}',-1)" aria-label="Decrease ${item.name}">−</button><span>${item.quantity}</span><button onclick="changeQuantity('${item.id}',1)" aria-label="Increase ${item.name}">+</button></div>
    <strong>₱${money(item.price * item.quantity)}</strong><button class="remove-btn" onclick="removeItem('${item.id}')">Remove</button></div>`).join('');
  document.getElementById('total').textContent = money(total);
}

function openModal(id) {
  const modal = document.getElementById(id);
  modal.classList.add('show'); modal.setAttribute('aria-hidden', 'false'); document.body.classList.add('modal-open');
}
function closeModal(id) {
  const modal = document.getElementById(id);
  modal.classList.remove('show'); modal.setAttribute('aria-hidden', 'true');
  if (!document.querySelector('.modal.show')) document.body.classList.remove('modal-open');
}
function openAccountModal() {
  if (currentUser) {
    if (confirm(`You are logged in as ${currentUser.name}. Log out?`)) {
      currentUser = null; localStorage.removeItem('krabbyCurrentUser'); updateAccountButton(); showToast('You have logged out.');
    }
    return;
  }
  setAccountMode('login'); openModal('accountModal');
}
function setAccountMode(mode) {
  accountMode = mode;
  const registering = mode === 'register';
  document.getElementById('accountTitle').textContent = registering ? 'CREATE ACCOUNT' : 'LOGIN';
  document.getElementById('accountIntro').textContent = registering ? 'Create an account before placing your order.' : 'Log in to continue with your order.';
  document.getElementById('nameField').classList.toggle('hidden', !registering);
  document.getElementById('accountName').required = registering;
  document.getElementById('accountPassword').autocomplete = registering ? 'new-password' : 'current-password';
  document.getElementById('accountSubmit').textContent = registering ? 'REGISTER' : 'LOG IN';
  document.getElementById('switchModeText').innerHTML = registering ? 'Already have an account? <button type="button" onclick="setAccountMode(\'login\')">Log in here</button>' : 'Don\'t have an account? <button type="button" onclick="setAccountMode(\'register\')">Register here</button>';
  document.getElementById('accountError').textContent = '';
}

async function hashPassword(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash)).map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function updateAccountButton() {
  const button = document.getElementById('accountButton');
  button.textContent = currentUser ? `HI, ${currentUser.name.split(' ')[0].toUpperCase()} ▾` : 'LOG IN';
}

document.getElementById('accountForm').addEventListener('submit', async event => {
  event.preventDefault();
  const name = document.getElementById('accountName').value.trim();
  const email = document.getElementById('accountEmail').value.trim().toLowerCase();
  const password = document.getElementById('accountPassword').value;
  const error = document.getElementById('accountError'); error.textContent = '';
  const users = JSON.parse(localStorage.getItem('krabbyUsers') || '[]');
  if (accountMode === 'register') {
    if (users.some(user => user.email === email)) { error.textContent = 'An account with this email already exists. Please log in.'; return; }
    const salt = crypto.randomUUID();
    const passwordHash = await hashPassword(password, salt);
    users.push({ name, email, salt, passwordHash });
    localStorage.setItem('krabbyUsers', JSON.stringify(users));
    currentUser = { name, email };
  } else {
    const user = users.find(item => item.email === email);
    if (!user || await hashPassword(password, user.salt) !== user.passwordHash) { error.textContent = 'Email or password is incorrect. Please try again.'; return; }
    currentUser = { name: user.name, email: user.email };
  }
  localStorage.setItem('krabbyCurrentUser', JSON.stringify(currentUser));
  updateAccountButton(); closeModal('accountModal');
  showToast(`Welcome${currentUser.name ? ', ' + currentUser.name.split(' ')[0] : ''}!`);
  if (cart.length > 0) openCheckoutModal();
});

function checkout() {
  if (cart.length === 0) { showToast('Your cart is empty. Add an item first.'); return; }
  if (!currentUser) { setAccountMode('login'); openModal('accountModal'); document.getElementById('accountIntro').textContent = 'Please log in or register before checking out.'; return; }
  openCheckoutModal();
}
function openCheckoutModal() {
  document.getElementById('customerName').value = currentUser?.name || '';
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  document.getElementById('checkoutSummary').innerHTML = `<strong>ORDER TOTAL</strong><strong>₱${money(total)}</strong><small>${cart.reduce((sum, item) => sum + item.quantity, 0)} item(s) in your order</small>`;
  openModal('checkoutModal');
}

document.getElementById('paymentMethod').addEventListener('change', event => {
  const method = event.target.value;
  const hint = document.getElementById('paymentHint');
  if (method === 'GCash' || method === 'Maya') hint.textContent = `${method} selected. This is a presentation demo; no payment will be processed.`;
  else if (method === 'Cash on Delivery') hint.textContent = 'Please prepare the exact amount when your order arrives.';
  else hint.textContent = 'Choose how you would like to pay.';
});

document.getElementById('checkoutForm').addEventListener('submit', event => {
  event.preventDefault();
  const name = document.getElementById('customerName').value.trim();
  const phone = document.getElementById('customerPhone').value.trim();
  const address = document.getElementById('customerAddress').value.trim();
  const payment = document.getElementById('paymentMethod').value;
  const error = document.getElementById('checkoutError'); error.textContent = '';
  if (!/^09\d{9}$/.test(phone)) { error.textContent = 'Enter a valid 11-digit Philippine mobile number starting with 09.'; return; }
  if (!address || !payment) { error.textContent = 'Please complete all delivery and payment details.'; return; }
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const orderLines = cart.map(item => `${item.name} x ${item.quantity} — ₱${money(item.price * item.quantity)}`).join('\n');
  const orderNumber = 'KB-' + Date.now().toString().slice(-7);
  const receipt = `KRABBY BURGER\nORDER RECEIPT\n${orderNumber}\n\nCustomer: ${name}\nMobile: ${phone}\nDelivery address: ${address}\nPayment: ${payment}\n\n${orderLines}\n\nTOTAL: ₱${money(total)}\n\nThank you for ordering!\n\nDEMO ONLY — no real payment or delivery has been arranged.`;
  closeModal('checkoutModal');
  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(`<html><head><title>Krabby Burger Receipt</title><style>body{font-family:Arial,sans-serif;padding:35px;color:#28221e}pre{white-space:pre-wrap;line-height:1.7;font-size:15px}.print{padding:10px 18px;background:#c65a32;color:white;border:0;cursor:pointer}</style></head><body><pre>${escapeHTML(receipt)}</pre><button class="print" onclick="window.print()">Print Receipt</button></body></html>`);
    printWindow.document.close();
  } else showToast('Your browser blocked the receipt window. Please allow pop-ups.');
  cart = []; displayCart(); document.getElementById('checkoutForm').reset();
});

function escapeHTML(value) {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}
function showToast(message) {
  const toast = document.getElementById('toast'); toast.textContent = message; toast.classList.add('visible');
  clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove('visible'), 2600);
}

document.querySelectorAll('.filter-btn').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('.filter-btn').forEach(item => item.classList.remove('active'));
  button.classList.add('active'); renderMenu(button.dataset.filter);
}));
document.getElementById('mobileMenuBtn').addEventListener('click', () => document.getElementById('navLinks').classList.toggle('open'));
document.querySelectorAll('.nav-links a').forEach(link => link.addEventListener('click', () => document.getElementById('navLinks').classList.remove('open')));
document.querySelectorAll('.modal').forEach(modal => modal.addEventListener('click', event => { if (event.target === modal) closeModal(modal.id); }));
document.addEventListener('keydown', event => { if (event.key === 'Escape') document.querySelectorAll('.modal.show').forEach(modal => closeModal(modal.id)); });

renderMenu(); displayCart(); updateAccountButton();
