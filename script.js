/* script.js - interactivity */
/* Requirements used:
 - variables, arrays/objects
 - functions (create, update, delete)
 - event handlers (click, submit, change)
 - DOM manipulation
 - simple validation & feedback
 - localStorage persistence
*/

const STORAGE_KEY = 'myfinance_v1';

/* ---------- initial data structures ---------- */
let state = {
  profile: {
    name: '',
    contact: '',
    currency: 'IDR',
    theme: 'light'
  },
  transactions: [
    // sample:
    // { id:'uuid', date:'2025-11-01', type:'expense', category:'makanan', amount:50000, method:'cash', note:'' }
  ]
};

/* ---------- helper utils ---------- */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2,7);
}

function loadState(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(raw){
    try{
      state = JSON.parse(raw);
    }catch(e){
      console.warn('gagal parse state', e);
    }
  }
  applyProfileToUI();
  renderTransactions();
}

function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/* ---------- DOM refs ---------- */
const transactionsTableBody = document.querySelector('#transactionsTable tbody');
const transactionForm = document.querySelector('#transactionForm');
const formPanel = document.querySelector('#formPanel');
const profilePanel = document.querySelector('#profilePanel');
const profileForm = document.querySelector('#profileForm');
const btnShowForm = document.querySelector('#btnShowForm');
const btnShowProfile = document.querySelector('#btnShowProfile');
const btnCancel = document.querySelector('#btnCancel');
const btnCloseProfile = document.querySelector('#btnCloseProfile');
const formFeedback = document.querySelector('#formFeedback');
const profileFeedback = document.querySelector('#profileFeedback');
const searchInput = document.querySelector('#searchInput');
const periodSelect = document.querySelector('#periodSelect');
const typeFilter = document.querySelector('#typeFilter');

/* summary refs */
const balanceEl = document.getElementById('balance');
const incomeTotalEl = document.getElementById('incomeTotal');
const expenseTotalEl = document.getElementById('expenseTotal');
const countTransactions = document.getElementById('countTransactions');
const avgAmount = document.getElementById('avgAmount');
const profileNameEl = document.getElementById('profileName');
const profileCurrencyEl = document.getElementById('profileCurrency');

/* ---------- render logic ---------- */
function applyProfileToUI(){
  profileNameEl.textContent = state.profile.name || '[Belum diisi]';
  profileCurrencyEl.textContent = state.profile.currency || 'IDR';
  document.getElementById('userName').value = state.profile.name || '';
  document.getElementById('userContact').value = state.profile.contact || '';
  document.getElementById('currency').value = state.profile.currency || 'IDR';
  document.getElementById('theme').value = state.profile.theme || 'light';

  // apply theme
  if(state.profile.theme === 'dark'){
    document.body.classList.add('theme-dark');
  }else{
    document.body.classList.remove('theme-dark');
  }
}

/* main render with filters and search */
function renderTransactions(){
  const q = searchInput.value.trim().toLowerCase();
  const period = periodSelect.value;
  const type = typeFilter.value;

  // compute summary
  let totalIncome = 0, totalExpense = 0;
  state.transactions.forEach(t=>{
    if(t.type === 'income') totalIncome += Number(t.amount);
    else totalExpense += Number(t.amount);
  });
  const balance = totalIncome - totalExpense;

  incomeTotalEl.textContent = formatCurrency(totalIncome);
  expenseTotalEl.textContent = formatCurrency(totalExpense);
  balanceEl.textContent = formatCurrency(balance);

  // filtered list
  let list = state.transactions.slice().sort((a,b)=>b.date.localeCompare(a.date));
  if(type !== 'all') list = list.filter(t=>t.type === type);

  if(q) list = list.filter(t=>{
    return (
      (t.category && t.category.toLowerCase().includes(q)) ||
      (t.note && t.note.toLowerCase().includes(q)) ||
      (t.method && t.method.toLowerCase().includes(q))
    );
  });

  if(period === 'month'){
    const now = new Date();
    const mm = now.getMonth();
    const yy = now.getFullYear();
    list = list.filter(t => {
      const d = new Date(t.date);
      return d.getFullYear() === yy && d.getMonth() === mm;
    });
  }

  // update table
  transactionsTableBody.innerHTML = '';
  if(list.length === 0){
    transactionsTableBody.innerHTML = `<tr><td colspan="7" style="color:var(--muted)">Belum ada transaksi</td></tr>`;
  }else{
    list.forEach(tx=>{
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${tx.date}</td>
        <td>${tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</td>
        <td>${escapeHtml(tx.category)}</td>
        <td>${formatCurrency(tx.amount)}</td>
        <td>${escapeHtml(tx.method||'')}</td>
        <td>${escapeHtml(tx.note||'')}</td>
        <td>
          <button class="action-btn edit" data-id="${tx.id}">Edit</button>
          <button class="action-btn delete" data-id="${tx.id}">Hapus</button>
        </td>
      `;
      transactionsTableBody.appendChild(tr);
    });
  }

  // derived stats
  countTransactions.textContent = state.transactions.length;
  avgAmount.textContent = state.transactions.length
    ? formatCurrency((state.transactions.reduce((s,t)=>s+Number(t.amount),0)) / state.transactions.length)
    : formatCurrency(0);
}

/* ---------- format & util ---------- */
function formatCurrency(n){
  const currency = state.profile.currency || 'IDR';
  if(currency === 'IDR'){
    return 'Rp ' + Number(n).toLocaleString('id-ID', {maximumFractionDigits:2});
  }else{
    return currency + ' ' + Number(n).toLocaleString(undefined, {maximumFractionDigits:2});
  }
}

function escapeHtml(s){
  if(!s) return '';
  return s
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;');
}

/* ---------- CRUD operations ---------- */
function addTransaction(tx){
  tx.id = uid();
  state.transactions.push(tx);
  saveState();
  renderTransactions();
}

function updateTransaction(id, updates){
  const idx = state.transactions.findIndex(t=>t.id===id);
  if(idx !== -1){
    state.transactions[idx] = {...state.transactions[idx], ...updates};
    saveState();
    renderTransactions();
  }
}

function deleteTransaction(id){
  if(!confirm('Hapus transaksi ini?')) return;
  state.transactions = state.transactions.filter(t=>t.id !== id);
  saveState();
  renderTransactions();
}

/* ---------- form handling ---------- */
btnShowForm.addEventListener('click', ()=> openForm());
btnCancel.addEventListener('click', ()=> closeForm());
btnShowProfile.addEventListener('click', ()=> openProfile());
btnCloseProfile.addEventListener('click', ()=> closeProfile());

transactionForm.addEventListener('submit', (ev)=>{
  ev.preventDefault();
  formFeedback.textContent = '';

  const id = document.getElementById('txId').value;
  const date = document.getElementById('date').value;
  const type = document.querySelector('input[name="type"]:checked').value;
  const amount = Number(document.getElementById('amount').value);
  const category = document.getElementById('category').value;
  const method = document.getElementById('method').value;
  const note = document.getElementById('note').value;

  if(!date || isNaN(amount) || amount < 0 || !category){
    formFeedback.style.color = 'var(--danger)';
    formFeedback.textContent = 'Validasi: pastikan tanggal, kategori, dan nominal (>=0) diisi dengan benar.';
    return;
  }

  const payload = { date, type, amount, category, method, note };

  if(id){
    updateTransaction(id, payload);
    formFeedback.style.color = 'var(--success)';
    formFeedback.textContent = 'Transaksi diperbarui.';
  }else{
    addTransaction(payload);
    formFeedback.style.color = 'var(--success)';
    formFeedback.textContent = 'Transaksi disimpan.';
  }

  setTimeout(()=>{ closeForm(); formFeedback.textContent=''; }, 700);
});

profileForm.addEventListener('submit', (ev)=>{
  ev.preventDefault();
  profileFeedback.textContent = '';

  const name = document.getElementById('userName').value.trim();
  const contact = document.getElementById('userContact').value.trim();
  const currency = document.getElementById('currency').value;
  const theme = document.getElementById('theme').value;

  if(!name){
    profileFeedback.style.color = 'var(--danger)';
    profileFeedback.textContent = 'Nama wajib diisi.';
    return;
  }

  state.profile = { name, contact, currency, theme };
  saveState();
  applyProfileToUI();

  profileFeedback.style.color = 'var(--success)';
  profileFeedback.textContent = 'Profil tersimpan.';

  setTimeout(()=>{ closeProfile(); profileFeedback.textContent=''; }, 700);
});

/* table edit/delete */
transactionsTableBody.addEventListener('click', (ev)=>{
  const target = ev.target;
  if(target.matches('.action-btn.edit')){
    const id = target.dataset.id;
    const tx = state.transactions.find(t=>t.id===id);
    if(tx) openForm(tx);
  }else if(target.matches('.action-btn.delete')){
    const id = target.dataset.id;
    deleteTransaction(id);
  }
});

/* filters/search */
searchInput.addEventListener('input', renderTransactions);
periodSelect.addEventListener('change', renderTransactions);
typeFilter.addEventListener('change', renderTransactions);

/* ---------- open/close panels ---------- */
function openForm(tx){
  formPanel.classList.remove('hidden');
  formPanel.setAttribute('aria-hidden','false');
  transactionForm.reset();
  document.getElementById('txId').value = '';
  document.getElementById('date').valueAsDate = new Date();
  formFeedback.textContent = '';

  if(tx){
    document.getElementById('formTitle').textContent = 'Edit Transaksi';
    document.getElementById('txId').value = tx.id;
    document.getElementById('date').value = tx.date;
    document.querySelector(`input[name="type"][value="${tx.type}"]`).checked = true;
    document.getElementById('amount').value = tx.amount;
    document.getElementById('category').value = tx.category;
    document.getElementById('method').value = tx.method;
    document.getElementById('note').value = tx.note || '';
  }else{
    document.getElementById('formTitle').textContent = 'Tambah Transaksi';
  }
}

function closeForm(){
  formPanel.classList.add('hidden');
  formPanel.setAttribute('aria-hidden','true');
}

function openProfile(){
  profilePanel.classList.remove('hidden');
  profilePanel.setAttribute('aria-hidden','false');
  profileFeedback.textContent='';
}

function closeProfile(){
  profilePanel.classList.add('hidden');
  profilePanel.setAttribute('aria-hidden','true');
}

// set filter default ke "bulan ini"
periodSelect.value = "month";


/* ---------- initial load ---------- */
loadState();


