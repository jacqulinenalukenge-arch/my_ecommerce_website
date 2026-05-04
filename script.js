const bar = document.getElementById('bar');
const closeBtn = document.getElementById('close');
const nav = document.getElementById('navbar');

// Open mobile nav when hamburger is clicked
if (bar && nav) {
    bar.addEventListener('click', (e) => {
        e.stopPropagation();
        nav.classList.add('active');
    });
}

// Close mobile nav when the close icon inside the menu is clicked
if (closeBtn && nav) {
    closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        nav.classList.remove('active');
    });
}

// Close nav when a navigation link is clicked (useful for single-page nav)
if (nav) {
    nav.querySelectorAll('a').forEach((link) => {
        // ignore the close anchor (it has id="close")
        if (link.id === 'close') return;
        link.addEventListener('click', () => {
            nav.classList.remove('active');
        });
    });
}

// Close the mobile nav when clicking outside of it
document.addEventListener('click', (e) => {
    if (!nav) return;
    const isOpen = nav.classList.contains('active');
    if (!isOpen) return;
    // if the click target is not inside the nav and not the hamburger, close it
    if (!e.target.closest('#navbar') && !e.target.closest('#bar')) {
        nav.classList.remove('active');
    }
});

// ============ SHOPPING CART FUNCTIONALITY ============
const CART_STORAGE_KEY = 'sleeplo_cart';

// Initialize cart on page load
document.addEventListener('DOMContentLoaded', function() {
    initializeCartSystem();
});

function initializeCartSystem() {
    // Load cart from localStorage when page loads
    loadCartFromStorage();
    
    // If we're on the shop page, attach cart button listeners
    const cartButtons = document.querySelectorAll('.cart');
    cartButtons.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const product = btn.closest('.pro');
            if (product) addProductToCart(product);
        });
    });
    
    // Make product containers clickable to open product detail page
    const productCards = document.querySelectorAll('.pro');
    productCards.forEach((card) => {
        // avoid binding twice if other handlers exist
        if (card.dataset.cardBound) return;
        card.dataset.cardBound = '1';
        card.addEventListener('click', (e) => {
            // if user clicked the cart icon, do not navigate
            if (e.target.closest('.cart') || e.target.closest('a.cart')) return;
            const p = getProductFromElement(card);
            const params = new URLSearchParams({
                id: p.id,
                name: p.name,
                price: p.price,
                image: p.image
            });
            window.location.href = 'sproduct.html?' + params.toString();
        });
    });
    
    // If we're on the cart page, render cart items
    if (document.getElementById('cart')) {
        renderCartPage();
    }
}

function getProductFromElement(element) {
    const img = element.querySelector('img')?.src || 'no-image.jpg';
    const name = element.querySelector('.des h5')?.textContent || 'Unknown Product';
    const priceText = element.querySelector('.des h4')?.textContent || 'Ugsh 0';
    const price = parseInt(priceText.replace(/[^\d]/g, '')) || 0;
    
    // Use an existing data-id if present, otherwise generate a stable id
    const existingId = element.dataset.id;
    const idSource = `${name}|${price}|${img}`;
    const id = existingId || generateIdFromString(idSource);

    return {
        id: id,
        name: name,
        price: price,
        image: img,
        quantity: 1
    };
}

// Simple deterministic string -> id function (djb2-like)
function generateIdFromString(str) {
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) + hash) + str.charCodeAt(i); /* hash * 33 + c */
        hash = hash & 0xffffffff; // keep it 32-bit
    }
    // Convert to positive base36 string
    return (hash >>> 0).toString(36);
}

function addProductToCart(productElement) {
    const product = getProductFromElement(productElement);
    const cart = getCart();
    
    const existingItem = cart.find(item => item.id === product.id);

    if (existingItem) {
        existingItem.quantity += 1;
        showNotification('Quantity updated!', 'success');
    } else {
        cart.push(product);
        showNotification('Product added to cart!', 'success');
    }
    
    saveCartToStorage(cart);
    updateCartIcon();
        // If on cart page, re-render and update totals
        if (document.getElementById('cart')) {
            renderCartPage();
            if (typeof window.updateTotal === 'function') window.updateTotal();
        }
}

// Add a product object (useful for product detail page)
function addProductObjectToCart(product) {
    const cart = getCart();
    // ensure product has a stable id
    const prodId = product.id || generateIdFromString(`${product.name}|${product.price}|${product.image}`);
    const existing = cart.find(item => item.id === prodId);
    if (existing) {
        existing.quantity += product.quantity || 1;
        showNotification('Quantity updated!', 'success');
    } else {
        cart.push({
            id: prodId,
            name: product.name,
            price: product.price || 0,
            image: product.image || 'no-image.jpg',
            quantity: product.quantity || 1
        });
        showNotification('Product added to cart!', 'success');
    }
    saveCartToStorage(cart);
    updateCartIcon();
        if (document.getElementById('cart')) {
            renderCartPage();
            if (typeof window.updateTotal === 'function') window.updateTotal();
        }
}

function removeProductFromCart(productId) {
    let cart = getCart();
    cart = cart.filter(item => item.id !== productId);
    saveCartToStorage(cart);
    renderCartPage();
    updateCartIcon();
    showNotification('Product removed from cart!', 'info');
        if (typeof window.updateTotal === 'function') window.updateTotal();
}

function updateProductQuantity(productId, newQuantity) {
    if (newQuantity <= 0) {
        removeProductFromCart(productId);
        return;
    }
    
    const cart = getCart();
    const item = cart.find(i => i.id === productId);
    if (item) {
        item.quantity = newQuantity;
        saveCartToStorage(cart);
            renderCartPage();
            if (typeof window.updateTotal === 'function') window.updateTotal();
    }
}

function getCart() {
    try {
        return JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]');
    } catch (e) {
        return [];
    }
}

function saveCartToStorage(cart) {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
}

function loadCartFromStorage() {
    // Normalize existing cart entries to ensure stable ids and merge duplicates
    const cart = getCart();
    const map = {};
    cart.forEach(item => {
        const id = item.id || generateIdFromString(`${item.name}|${item.price}|${item.image}`);
        if (!map[id]) {
            map[id] = { ...item, id: id };
        } else {
            map[id].quantity = (Number(map[id].quantity) || 0) + (Number(item.quantity) || 0);
        }
    });
    const normalized = Object.values(map);
    saveCartToStorage(normalized);
    updateCartIcon();
}

function updateCartIcon() {
    const cart = getCart();
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
}

function renderCartPage() {
    const cart = getCart();
    const tbody = document.querySelector('#cart table tbody');
    
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (cart.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px; color: #999;">Your cart is empty</td></tr>';
        return;
    }
    
    let subtotal = 0;
    
    cart.forEach((item) => {
        const itemTotal = item.price * item.quantity;
        subtotal += itemTotal;
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><a href="#" onclick="removeFromCart('${item.id}'); return false;"><i class="fa-solid fa-circle-xmark" style="color: #c00; cursor: pointer;"></i></a></td>
            <td><img src="${item.image}" alt="${item.name}" style="max-width: 70px; border-radius: 6px;"></td>
            <td>${item.name}</td>
            <td>Ushs ${item.price.toLocaleString()}</td>
            <td><input type="number" value="${item.quantity}" min="1" onchange="updateQuantity('${item.id}', this.value)"></td>
            <td>Ushs ${itemTotal.toLocaleString()}</td>
        `;
        tbody.appendChild(row);
    });
    
    document.getElementById('subtotal-amount').textContent = 'Ushs ' + subtotal.toLocaleString();
        document.getElementById('subtotal-amount').textContent = 'Ushs ' + subtotal.toLocaleString();
        // Let coupon/checkout logic compute final total if available
        if (typeof window.updateTotal === 'function') {
            // store subtotal temporarily for updateTotal to read from cart
            // updateTotal will recalculate subtotal itself from the cart
            window.updateTotal();
        } else {
            document.getElementById('total-amount').textContent = 'Ushs ' + subtotal.toLocaleString();
            document.getElementById('order-total').textContent = 'Ushs ' + subtotal.toLocaleString();
        }
}

function removeFromCart(productId) {
    if (confirm('Remove this product from cart?')) {
        removeProductFromCart(productId);
    }
}

function updateQuantity(productId, newQuantity) {
    const qty = parseInt(newQuantity);
    if (qty >= 1) {
        updateProductQuantity(productId, qty);
    }
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        background-color: ${type === 'success' ? '#088178' : '#007bff'};
        color: white;
        border-radius: 8px;
        z-index: 9998;
        font-weight: 600;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        animation: slideInRight 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 2500);
}

if (!document.getElementById('cart-animations')) {
    const style = document.createElement('style');
    style.id = 'cart-animations';
    style.textContent = `
        @keyframes slideInRight {
            from { transform: translateX(400px); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideOutRight {
            from { transform: translateX(0); opacity: 1; }
            to { transform: translateX(400px); opacity: 0; }
        }
    `;
    document.head.appendChild(style);
}

