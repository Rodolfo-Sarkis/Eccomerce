/* app.js — lógica de produtos, carrinho, cupom, frete, checkout e cadastro de clientes */

/* ========= PRODUTOS ========= */
const PRODUCTS = [
  { id:'p1', name:'Barbante Premium 100g', price:19.90, stock:50, img:'https://via.placeholder.com/600x400?text=Barbante' },
  { id:'p2', name:'Agulha para Bordado', price:7.50, stock:200, img:'https://via.placeholder.com/600x400?text=Agulha' },
  { id:'p3', name:'Kit Aquarela', price:45.00, stock:30, img:'https://via.placeholder.com/600x400?text=Kit+Aquarela' },
  { id:'p4', name:'Tecido Floral 1m', price:32.90, stock:20, img:'https://via.placeholder.com/600x400?text=Tecido' },
  { id:'p5', name:'Bastidor Madeira 20cm', price:26.00, stock:15, img:'https://via.placeholder.com/600x400?text=Bastidor' },
  { id:'p6', name:'Linha Amigurumi (cores)', price:12.00, stock:60, img:'https://via.placeholder.com/600x400?text=Linha' }
];
const CATEGORIES = ['Bordado','Lãs & Barbantes','Pintura','Patchwork','Kits','Casa & Decoração'];

/* ========= CARRINHO ========= */
const CART_KEY = 'vitrine_artesanal_cart_v1';
let cart = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
let coupon = null;
let frete = 0;

const COUPONS = {
  'PRIMEIRA5': {type:'percent', value:5},
  'DESCONTO10': {type:'fixed', value:10},
  'FRETEGRATIS': {type:'frete', value:0}
};

/* ========= CLIENTES ========= */
const CLIENTS_KEY = 'vitrine_artesanal_clients_v1';
let clients = JSON.parse(localStorage.getItem(CLIENTS_KEY) || '[]');
let currentClient = null; // cliente logado/selecionado

/* ========= UTILS ========= */
const $ = id => document.getElementById(id);
function formatMoney(v){ return v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); }
function saveCart(){ localStorage.setItem(CART_KEY, JSON.stringify(cart)); updateCartCount(); }
function saveClients(){ localStorage.setItem(CLIENTS_KEY, JSON.stringify(clients)); }

/* ========= CATEGORIAS ========= */
function renderCategories(){
  const el = $('categoriesList');
  if(!el) return;
  el.innerHTML = '';
  CATEGORIES.forEach(c=>{
    const li = document.createElement('li');
    li.textContent = c;
    el.appendChild(li);
  });
}

/* ========= PRODUTOS ========= */
function renderProducts(list = PRODUCTS){
  const grid = $('productsGrid');
  if(!grid) return;
  grid.innerHTML = '';
  list.forEach(p=>{
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <img src="${p.img}" alt="${p.name}">
      <h3>${p.name}</h3>
      <div class="muted">${p.stock} em estoque</div>
      <div class="price-row">
        <div class="price">${formatMoney(p.price)}</div>
        <div>
          <button class="btn" data-id="${p.id}">Adicionar</button>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
  document.querySelectorAll('.card .btn').forEach(b=>{
    b.addEventListener('click', e=>{
      addToCart(e.currentTarget.dataset.id, 1);
    });
  });
}

/* ========= CARRINHO ========= */
function updateCartCount(){
  const count = Object.values(cart).reduce((s,n)=>s+n,0);
  if($('cartCount')) $('cartCount').textContent = count;
}
function addToCart(id, qty = 1){
  const prod = PRODUCTS.find(p=>p.id===id);
  if(!prod) return alert('Produto não encontrado');
  const current = cart[id]||0;
  if(current + qty > prod.stock) return alert('Estoque insuficiente');
  cart[id] = current + qty;
  saveCart();
  showToast(`${prod.name} adicionado ao carrinho`);
}
function renderCartDrawer(){
  const itemsWrap = $('cartItems');
  if(!itemsWrap) return;
  itemsWrap.innerHTML = '';
  const keys = Object.keys(cart);
  if(keys.length === 0){
    itemsWrap.innerHTML = '<div class="muted">Carrinho vazio</div>';
  } else {
    keys.forEach(id=>{
      const p = PRODUCTS.find(x=>x.id===id);
      const qty = cart[id];
      const item = document.createElement('div');
      item.className = 'cart-item';
      item.innerHTML = `
        <img src="${p.img}" alt="${p.name}">
        <div style="flex:1">
          <div style="display:flex;justify-content:space-between;align-items:center"><strong>${p.name}</strong><div>${formatMoney(p.price)}</div></div>
          <div class="muted">${p.stock} em estoque</div>
          <div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center">
            <div class="qty-controls">
              <button class="btn qty-dec" data-id="${id}">-</button>
              <div style="min-width:28px;text-align:center">${qty}</div>
              <button class="btn qty-inc" data-id="${id}">+</button>
            </div>
            <button class="btn ghost remove" data-id="${id}">Remover</button>
          </div>
        </div>
      `;
      itemsWrap.appendChild(item);
    });
  }
  const subtotal = keys.reduce((s,id)=>{ const p = PRODUCTS.find(x=>x.id===id); return s + p.price * cart[id]; }, 0);
  const discount = calculateDiscount(subtotal);
  const total = Math.max(0, subtotal - discount + frete);
  if($('subtotalText')) $('subtotalText').textContent = formatMoney(subtotal);
  if($('discountText')) $('discountText').textContent = '-' + formatMoney(discount);
  if($('totalText')) $('totalText').textContent = formatMoney(total);
  document.querySelectorAll('.qty-inc').forEach(b => b.addEventListener('click', e => changeQty(e.currentTarget.dataset.id, +1)));
  document.querySelectorAll('.qty-dec').forEach(b => b.addEventListener('click', e => changeQty(e.currentTarget.dataset.id, -1)));
  document.querySelectorAll('.remove').forEach(b => b.addEventListener('click', e => removeItem(e.currentTarget.dataset.id)));
}
function changeQty(id, delta){
  const p = PRODUCTS.find(x=>x.id===id);
  if(!p) return;
  const next = (cart[id]||0) + delta;
  if(next < 1){
    if(confirm('Remover item do carrinho?')) delete cart[id];
    else return;
  } else if(next > p.stock) { alert('Estoque insuficiente'); return; }
  else cart[id] = next;
  saveCart();
  renderCartDrawer();
}
function removeItem(id){
  delete cart[id];
  saveCart();
  renderCartDrawer();
}
function clearCart(){
  cart = {};
  saveCart();
  renderCartDrawer();
}

/* ========= CUPOM & FRETE ========= */
function applyCoupon(code){
  code = (code||'').trim().toUpperCase();
  if(!code) return alert('Digite um cupom');
  const c = COUPONS[code];
  if(!c) return alert('Cupom inválido');
  coupon = { code, ...c };
  showToast('Cupom aplicado: ' + code);
  renderCartDrawer();
}
function calculateDiscount(subtotal){
  if(!coupon) return 0;
  if(coupon.type === 'percent') return subtotal * (coupon.value/100);
  if(coupon.type === 'fixed') return coupon.value;
  return 0;
}
function calcularFretePorCEP(cep){
  if(!/^\d{8}$/.test(cep)) { alert('CEP inválido. Use apenas números (8 dígitos).'); return; }
  const last = parseInt(cep[cep.length-1],10);
  frete = 15 + (last % 5) * 5;
  if(coupon && coupon.type === 'frete') frete = 0;
  if($('freteInfo')) $('freteInfo').textContent = 'Frete estimado: ' + formatMoney(frete);
  renderCartDrawer();
}

/* ========= CLIENTES ========= */
function addClient(data){
  // data: { nome, email, telefone, endereco }
  if(!data.nome || !data.email) { alert('Nome e e-mail são obrigatórios'); return; }
  const exists = clients.some(c => c.email === data.email);
  if(exists) { alert('E-mail já cadastrado'); return; }
  clients.push(data);
  saveClients();
  currentClient = data;
  showToast('Cliente cadastrado com sucesso!');
}
function selectClientByEmail(email){
  const found = clients.find(c => c.email === email);
  if(!found) { alert('Cliente não encontrado'); return; }
  currentClient = found;
  showToast(`Cliente ${found.nome} selecionado`);
}
function listClients(){
  return clients;
}

/* ========= CHECKOUT ========= */
function goToCheckout(){
  const items = Object.keys(cart).map(id => {
    const p = PRODUCTS.find(x=>x.id===id);
    return { id: p.id, name: p.name, price: p.price, qty: cart[id] };
  });
  if(items.length === 0) return alert('Carrinho vazio');
  if(!currentClient) return alert('Selecione ou cadastre um cliente antes de finalizar');
  const payload = {
    cliente: currentClient,
    items,
    subtotal: parseFloat($('subtotalText').textContent.replace(/\D/g,''))/100 || 0,
    discount: parseFloat($('discountText').textContent.replace(/\D/g,''))/100 || 0,
    frete
  };
  localStorage.setItem('checkout_payload', JSON.stringify(payload));
  window.location.href = 'checkout.html';
}

/* ========= UI HELPERS ========= */
function showToast(msg){
  const t = document.createElement('div');
  t.textContent = msg;
  t.style.position = 'fixed';
  t.style.left = '50%';
  t.style.transform = 'translateX(-50%)';
  t.style.bottom = '24px';
  t.style.background = 'rgba(0,0,0,0.85)';
  t.style.color = '#fff';
  t.style.padding = '10px 14px';
  t.style.borderRadius = '8px';
  t.style.zIndex = 200;
  document.body.appendChild(t);
  setTimeout(()=>t.remove(),2000);
}

/* ========= INIT ========= */
document.addEventListener('DOMContentLoaded', ()=>{
  renderCategories();
  renderProducts();
  updateCartCount();

  if($('searchInput')){
    $('searchInput').addEventListener('input', e=>{
      const q = e.target.value.trim().toLowerCase();
      if(!q) return renderProducts();
      renderProducts(PRODUCTS.filter(p => (p.name + ' ' + (p.tag||'') + ' ' + (p.category||'')).toLowerCase().includes(q)));
    });
  }
  if($('openCartBtn')) $('openCartBtn').addEventListener('click', ()=>{
    const drawer = $('cartDrawer');
    if(drawer.style.display === 'flex'){ drawer.style.display = 'none'; drawer.setAttribute('aria-hidden','true'); }
    else { drawer.style.display = 'flex'; drawer.setAttribute('aria-hidden','false'); renderCartDrawer(); }
  });
  if($('closeCartBtn')) $('closeCartBtn').addEventListener('click', ()=>{ $('cartDrawer').style.display = 'none'; $('cartDrawer').setAttribute('aria-hidden','true'); });
  if($('applyCouponBtn')) $('applyCouponBtn').addEventListener('click', ()=> applyCoupon($('couponInput').value) );
  if($('calcFreteBtn')) $('calcFreteBtn').addEventListener('click', ()=> calcularFretePorCEP($('cepInput') ? $('cepInput').value : $('cepInput') ) );
  const cepInputEl = document.querySelector('#cepInput');
  if(cepInputEl) {
    cepInputEl.addEventListener('keydown', (e)=>{ if(e.key === 'Enter') calcularFretePorCEP(cepInputEl.value); });
  }
  if($('checkoutBtn')) $('checkoutBtn').addEventListener('click', goToCheckout);
  if($('clearCartBtn')) $('clearCartBtn').addEventListener('click', ()=>{ if(confirm('Limpar carrinho?')) clearCart(); });

  /* Eventos para cadastro de cliente (exemplo) */
  if($('clientForm')){
    $('clientForm').addEventListener('submit', e=>{
      e.preventDefault();
      const data = {
        nome: $('clientName').value,
        email: $('clientEmail').value,
        telefone: $('clientPhone').value,
        endereco: $('clientAddress').value
      };
      addClient(data);
      e.target.reset();
    });
  }
});

/* ========= DEBUG ========= */
window.__Vitrine = { addToCart, renderProducts, renderCartDrawer, PRODUCTS, addClient, selectClientByEmail, listClients };


// Abrir modal
const btnMinhaConta = document.getElementById('btnMinhaConta');
const modal = document.getElementById('modalMinhaConta');
const closeModalBtn = document.getElementById('closeModalBtn');
const formCadastro = document.getElementById('formCadastro');

btnMinhaConta.addEventListener('click', () => {
  modal.style.display = 'flex';
  modal.setAttribute('aria-hidden', 'false');
});

closeModalBtn.addEventListener('click', () => {
  modal.style.display = 'none';
  modal.setAttribute('aria-hidden', 'true');
});

window.addEventListener('click', (e) => {
  if(e.target === modal){
    modal.style.display = 'none';
    modal.setAttribute('aria-hidden', 'true');
  }
});

// Salvar cadastro no localStorage
formCadastro.addEventListener('submit', (e) => {
  e.preventDefault();
  const nome = document.getElementById('nomeInput').value.trim();
  const email = document.getElementById('emailInput').value.trim();
  const senha = document.getElementById('senhaInput').value;

  if(!nome || !email || !senha){
    alert('Preencha todos os campos.');
    return;
  }

  // Salvando usuário (simples, sem segurança real)
  const usuario = { nome, email, senha };
  localStorage.setItem('usuarioMinhaConta', JSON.stringify(usuario));

  alert('Cadastro realizado com sucesso!');
  formCadastro.reset();
  modal.style.display = 'none';
  modal.setAttribute('aria-hidden', 'true');
});
