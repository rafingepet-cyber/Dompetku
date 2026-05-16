const API_BASE = '/api/';

const mainBalance = document.getElementById('main-balance');
const heroBalance = document.getElementById('hero-balance');
const transactionList = document.getElementById('transaction-list');
const modal = document.getElementById('modal');
const modalTitle = document.getElementById('modal-title');
const modalAmount = document.getElementById('modal-amount');
const modalDesc = document.getElementById('modal-desc');
const modalConfirm = document.getElementById('modal-confirm');
const toast = document.getElementById('toast');
const hamburger = document.querySelector('.hamburger');
const navLinks = document.querySelector('.nav-links');
const orderForm = document.getElementById('orderForm');

let currentModalType = '';
let userId = localStorage.getItem('dompetku_uid');
if (!userId) {
    userId = 'user_' + Math.random().toString(36).substring(2, 15);
    localStorage.setItem('dompetku_uid', userId);
}

async function api(url, data = null) {
    try {
        const options = {
            method: data ? 'POST' : 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-User-ID': userId
            }
        };
        if (data) options.body = JSON.stringify(data);
        const res = await fetch(API_BASE + url, options);
        return await res.json();
    } catch (err) {
        showToast('Gagal konek ke server!', 'error');
        return { success: false };
    }
}

function formatRupiah(num) {
    return 'Rp ' + Number(num).toLocaleString('id-ID');
}

async function loadBalance() {
    const data = await api('balance');
    if (data.success) {
        mainBalance.textContent = formatRupiah(data.balance);
        heroBalance.textContent = formatRupiah(data.balance);
    }
}

async function loadHistory() {
    const data = await api('history');
    if (data.success && data.transactions.length > 0) {
        transactionList.innerHTML = data.transactions.map(t => `
            <div class="transaction-item ${t.type}">
                <div class="transaction-info">
                    <h4>${escapeHtml(t.description || (t.type === 'income' ? 'Nabung' : 'Tarik'))}</h4>
                    <small>${t.date}</small>
                </div>
                <div class="transaction-amount">
                    ${t.type === 'income' ? '+' : '-'} ${formatRupiah(t.amount)}
                </div>
            </div>
        `).join('');
    } else {
        transactionList.innerHTML = '<div class="empty-state">Belum ada transaksi</div>';
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function openModal(type) {
    currentModalType = type;
    modalTitle.textContent = type === 'nabung' ? 'Nabung Uang' : 'Tarik Uang';
    modalAmount.value = '';
    modalDesc.value = '';
    modalConfirm.textContent = type === 'nabung' ? 'Nabung Sekarang' : 'Tarik Sekarang';
    modalConfirm.style.background = type === 'nabung'
        ? 'linear-gradient(135deg, #10b981, #059669)'
        : 'linear-gradient(135deg, #ef4444, #dc2626)';
    modal.classList.add('active');
    setTimeout(() => modalAmount.focus(), 100);
}

function closeModal() {
    modal.classList.remove('active');
    currentModalType = '';
}

async function handleModalConfirm() {
    const amount = modalAmount.value.trim();
    const desc = modalDesc.value.trim();
    if (!amount) {
        showToast('Masukkan jumlah uang!', 'error');
        modalAmount.focus();
        return;
    }
    const cleanAmount = amount.replace(/\./g, '').replace(/,/g, '');
    const endpoint = currentModalType === 'nabung' ? 'deposit' : 'withdraw';
    modalConfirm.disabled = true;
    modalConfirm.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Memproses...';
    const data = await api(endpoint, { amount: parseInt(cleanAmount), description: desc });
    modalConfirm.disabled = false;
    modalConfirm.textContent = currentModalType === 'nabung' ? 'Nabung Sekarang' : 'Tarik Sekarang';
    if (data.success) {
        showToast(data.message, 'success');
        mainBalance.textContent = formatRupiah(data.balance);
        heroBalance.textContent = formatRupiah(data.balance);
        loadHistory();
        closeModal();
    } else {
        showToast(data.message || 'Gagal!', 'error');
    }
}

function showToast(message, type = 'success') {
    toast.textContent = message;
    toast.className = 'toast ' + type;
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => toast.classList.remove('show'), 3000);
}

function selectService(service) {
    const select = document.getElementById('orderService');
    if (service === 'website') select.value = 'Website Basic - Rp 25.000';
    else if (service === 'bot') select.value = 'Bot Basic - Rp 25.000';
    document.getElementById('order').scrollIntoView({ behavior: 'smooth' });
    showToast('Jasa dipilih! Silakan lengkapi form.');
}

async function handleOrderSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('orderName').value.trim();
    const phone = document.getElementById('orderPhone').value.trim();
    const service = document.getElementById('orderService').value;
    const detail = document.getElementById('orderDetail').value.trim();
    if (!name || !phone || !service || !detail) {
        showToast('Lengkapi semua field!', 'error');
        return;
    }
    const phoneClean = phone.replace(/\D/g, '');
    if (phoneClean.length < 10 || phoneClean.length > 15) {
        showToast('Nomor WA tidak valid!', 'error');
        return;
    }
    const btn = orderForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Mengirim...';
    const data = await api('order', { name, phone, service, detail });
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-paper-plane"></i> Kirim Pesanan';
    if (data.success) {
        showToast(data.message, 'success');
        orderForm.reset();
    } else {
        showToast(data.message || 'Gagal kirim pesanan!', 'error');
    }
}

function setupEventListeners() {
    modalConfirm.addEventListener('click', handleModalConfirm);
    modalAmount.addEventListener('keypress', (e) => { if (e.key === 'Enter') handleModalConfirm(); });
    modalDesc.addEventListener('keypress', (e) => { if (e.key === 'Enter') handleModalConfirm(); });
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('active')) closeModal(); });
    hamburger.addEventListener('click', () => {
        navLinks.classList.toggle('active');
        const spans = hamburger.querySelectorAll('span');
        if (navLinks.classList.contains('active')) {
            spans[0].style.transform = 'rotate(45deg) translate(5px, 5px)';
            spans[1].style.opacity = '0';
            spans[2].style.transform = 'rotate(-45deg) translate(5px, -5px)';
        } else {
            spans[0].style.transform = 'none';
            spans[1].style.opacity = '1';
            spans[2].style.transform = 'none';
        }
    });
    document.querySelectorAll('.nav-links a').forEach(link => {
        link.addEventListener('click', () => {
            navLinks.classList.remove('active');
            const spans = hamburger.querySelectorAll('span');
            spans[0].style.transform = 'none';
            spans[1].style.opacity = '1';
            spans[2].style.transform = 'none';
        });
    });
    orderForm.addEventListener('submit', handleOrderSubmit);
    window.addEventListener('scroll', () => {
        const navbar = document.querySelector('.navbar');
        if (window.scrollY > 50) {
            navbar.style.background = 'rgba(15, 23, 42, 0.95)';
            navbar.style.boxShadow = '0 4px 30px rgba(0,0,0,0.3)';
        } else {
            navbar.style.background = 'rgba(15, 23, 42, 0.8)';
            navbar.style.boxShadow = 'none';
        }
    });
}

function animateOnScroll() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, { threshold: 0.1 });
    document.querySelectorAll('.service-card, .glass-card, .section-header').forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(30px)';
        el.style.transition = 'all 0.6s ease';
        observer.observe(el);
    });
}

document.addEventListener('DOMContentLoaded', () => {
    loadBalance();
    loadHistory();
    setupEventListeners();
    animateOnScroll();
});

