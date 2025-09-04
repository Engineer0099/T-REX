import {db , utils, appState, updateCartCount, COLLECTIONS, TANZANIA_REGIONS, ORDER_STATUS} from "./firebase-config.js";
import { authManager } from "./auth.js";


// Shopping Cart and Ordering System for Tanzania Marketplace

export class CartManager {
    constructor() {
        this.cartModal = document.getElementById('cartModal');
        this.cartItems = document.getElementById('cartItems');
        this.cartTotal = document.getElementById('cartTotal');
        this.cartBtn = document.getElementById('cartBtn');
        this.checkoutBtn = document.getElementById('checkoutBtn');
        
        this.initializeEventListeners();
        this.loadCart();
    }

    initializeEventListeners() {
        // Cart button
        this.cartBtn.addEventListener('click', () => {
            this.openCartModal();
        });

        // Close cart modal
        document.getElementById('closeCartModal').addEventListener('click', () => {
            this.closeCartModal();
        });

        // Checkout button
        this.checkoutBtn.addEventListener('click', () => {
            this.proceedToCheckout();
        });

        // Click outside modal to close
        this.cartModal.addEventListener('click', (e) => {
            if (e.target === this.cartModal) {
                this.closeCartModal();
            }
        });
    }

    loadCart() {
        // Load cart from localStorage or user-specific storage
        const userId = authManager.currentUser?.uid;
        const cartKey = userId ? `cart_${userId}` : 'cart';
        
        const savedCart = localStorage.getItem(cartKey);
        if (savedCart) {
            appState.cart = JSON.parse(savedCart);
        }
        
        this.updateCartDisplay();
        updateCartCount();
    }

    async addToCart(productId, quantity = 1) {
        try {
            // Get product details
            const productDoc = await db.collection(COLLECTIONS.PRODUCTS).doc(productId).get();
            
            if (!productDoc.exists) {
                utils.showNotification('Product not found', 'error');
                return;
            }

            const product = { id: productDoc.id, ...productDoc.data() };
            
            // Check if product is already in cart
            const existingItemIndex = appState.cart.findIndex(item => item.productId === productId);
            
            if (existingItemIndex > -1) {
                // Update quantity
                appState.cart[existingItemIndex].quantity += quantity;
                utils.showNotification('Cart updated!', 'success');
            } else {
                // Add new item
                const cartItem = {
                    productId: productId,
                    title: product.title,
                    price: product.price,
                    image: product.images[0] || 'https://via.placeholder.com/80x80?text=No+Image',
                    sellerId: product.sellerId,
                    sellerName: product.sellerName,
                    deliveryFee: product.deliveryFee || 0,
                    quantity: quantity,
                    addedAt: new Date().toISOString()
                };
                
                appState.cart.push(cartItem);
                utils.showNotification('Added to cart!', 'success');
            }
            
            this.saveCart();
            this.updateCartDisplay();
            updateCartCount();
            
        } catch (error) {
            console.error('Error adding to cart:', error);
            utils.showNotification('Error adding to cart', 'error');
        }
    }

    removeFromCart(productId) {
        appState.cart = appState.cart.filter(item => item.productId !== productId);
        this.saveCart();
        this.updateCartDisplay();
        updateCartCount();
        utils.showNotification('Item removed from cart', 'info');
    }

    updateQuantity(productId, newQuantity) {
        if (newQuantity <= 0) {
            this.removeFromCart(productId);
            return;
        }

        const itemIndex = appState.cart.findIndex(item => item.productId === productId);
        if (itemIndex > -1) {
            appState.cart[itemIndex].quantity = newQuantity;
            this.saveCart();
            this.updateCartDisplay();
            updateCartCount();
        }
    }

    saveCart() {
        const userId = authManager.currentUser?.uid;
        const cartKey = userId ? `cart_${userId}` : 'cart';
        localStorage.setItem(cartKey, JSON.stringify(appState.cart));
    }

    updateCartDisplay() {
        if (appState.cart.length === 0) {
            this.cartItems.innerHTML = `
                <div class="empty-cart">
                    <i class="fas fa-shopping-cart"></i>
                    <p>Your cart is empty</p>
                    <button class="btn primary" onclick="cartManager.closeCartModal()">
                        Continue Shopping
                    </button>
                </div>
            `;
            this.cartTotal.textContent = '0';
            this.checkoutBtn.disabled = true;
            return;
        }

        this.cartItems.innerHTML = appState.cart.map(item => 
            this.createCartItemHTML(item)
        ).join('');

        const total = this.calculateTotal();
        this.cartTotal.textContent = utils.formatCurrency(total).replace('TSh', '');
        this.checkoutBtn.disabled = false;
    }

    createCartItemHTML(item) {
        const itemTotal = (item.price + item.deliveryFee) * item.quantity;
        
        return `
            <div class="cart-item" data-product-id="${item.productId}">
                <img src="${item.image}" alt="${item.title}" class="cart-item-image">
                
                <div class="cart-item-info">
                    <div class="cart-item-title">${item.title}</div>
                    <div class="cart-item-seller">by ${item.sellerName}</div>
                    <div class="cart-item-price">${utils.formatCurrency(item.price)}</div>
                    ${item.deliveryFee > 0 ? `
                        <div class="cart-item-delivery">
                            Delivery: ${utils.formatCurrency(item.deliveryFee)}
                        </div>
                    ` : '<div class="cart-item-delivery">Free Delivery</div>'}
                    
                    <div class="cart-item-controls">
                        <button class="quantity-btn" onclick="cartManager.updateQuantity('${item.productId}', ${item.quantity - 1})">
                            <i class="fas fa-minus"></i>
                        </button>
                        
                        <input type="number" class="quantity-input" value="${item.quantity}" 
                               min="1" max="99"
                               onchange="cartManager.updateQuantity('${item.productId}', parseInt(this.value))">
                        
                        <button class="quantity-btn" onclick="cartManager.updateQuantity('${item.productId}', ${item.quantity + 1})">
                            <i class="fas fa-plus"></i>
                        </button>
                        
                        <button class="remove-item-btn" onclick="cartManager.removeFromCart('${item.productId}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                
                <div class="cart-item-total">
                    ${utils.formatCurrency(itemTotal)}
                </div>
            </div>
        `;
    }

    calculateTotal() {
        return appState.cart.reduce((total, item) => {
            return total + ((item.price + item.deliveryFee) * item.quantity);
        }, 0);
    }

    openCartModal() {
        this.updateCartDisplay();
        this.cartModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    closeCartModal() {
        this.cartModal.classList.remove('active');
        document.body.style.overflow = '';
    }

    proceedToCheckout() {
        authManager.requireAuth(() => {
            this.showCheckoutModal();
        });
    }

    showCheckoutModal() {
        const checkoutModal = this.createCheckoutModal();
        document.body.appendChild(checkoutModal);
        checkoutModal.classList.add('active');
    }

    createCheckoutModal() {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = 'checkoutModal';
        
        const total = this.calculateTotal();
        const itemCount = appState.cart.reduce((count, item) => count + item.quantity, 0);
        
        modal.innerHTML = `
            <div class="modal-content large">
                <div class="modal-header">
                    <h3>Checkout</h3>
                    <button class="close-modal" onclick="this.closest('.modal').remove(); document.body.style.overflow = '';">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                
                <div class="modal-body">
                    <div class="checkout-container">
                        <div class="checkout-form">
                            <h4>Delivery Information</h4>
                            <form id="checkoutForm">
                                <div class="form-group">
                                    <label for="deliveryName">Full Name</label>
                                    <input type="text" id="deliveryName" value="${authManager.currentUser.displayName}" required>
                                </div>
                                
                                <div class="form-group">
                                    <label for="deliveryPhone">Phone Number</label>
                                    <input type="tel" id="deliveryPhone" value="${authManager.currentUser.profile?.phone || ''}" required>
                                </div>
                                
                                <div class="form-group">
                                    <label for="deliveryRegion">Region</label>
                                    <select id="deliveryRegion" required>
                                        <option value="">Select Region</option>
                                        ${TANZANIA_REGIONS.map(region => `
                                            <option value="${region.value}" ${region.value === authManager.currentUser.profile?.region ? 'selected' : ''}>
                                                ${region.label}
                                            </option>
                                        `).join('')}
                                    </select>
                                </div>
                                
                                <div class="form-group">
                                    <label for="deliveryAddress">Delivery Address</label>
                                    <textarea id="deliveryAddress" rows="3" placeholder="Enter your full delivery address" required></textarea>
                                </div>
                                
                                <div class="form-group">
                                    <label for="orderNotes">Order Notes (Optional)</label>
                                    <textarea id="orderNotes" rows="2" placeholder="Any special instructions for your order"></textarea>
                                </div>
                                
                                <div class="form-group">
                                    <label for="paymentMethod">Payment Method</label>
                                    <select id="paymentMethod" required>
                                        <option value="">Select Payment Method</option>
                                        <option value="cash_on_delivery">Cash on Delivery</option>
                                        <option value="mobile_money">Mobile Money (M-Pesa, Tigo Pesa, Airtel Money)</option>
                                        <option value="bank_transfer">Bank Transfer</option>
                                    </select>
                                </div>
                                
                                <div id="paymentDetails" style="display: none;">
                                    <!-- Payment-specific fields will be added here -->
                                </div>
                            </form>
                        </div>
                        
                        <div class="checkout-summary">
                            <h4>Order Summary</h4>
                            <div class="order-items">
                                ${appState.cart.map(item => `
                                    <div class="order-item">
                                        <img src="${item.image}" alt="${item.title}" class="order-item-image">
                                        <div class="order-item-info">
                                            <div class="order-item-title">${item.title}</div>
                                            <div class="order-item-seller">by ${item.sellerName}</div>
                                            <div class="order-item-price">
                                                ${utils.formatCurrency(item.price)} × ${item.quantity}
                                            </div>
                                            ${item.deliveryFee > 0 ? `
                                                <div class="order-item-delivery">
                                                    Delivery: ${utils.formatCurrency(item.deliveryFee)}
                                                </div>
                                            ` : ''}
                                        </div>
                                        <div class="order-item-total">
                                            ${utils.formatCurrency((item.price + item.deliveryFee) * item.quantity)}
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                            
                            <div class="order-totals">
                                <div class="total-line">
                                    <span>Items (${itemCount}):</span>
                                    <span>${utils.formatCurrency(total)}</span>
                                </div>
                                <div class="total-line final">
                                    <span><strong>Total:</strong></span>
                                    <span><strong>${utils.formatCurrency(total)}</strong></span>
                                </div>
                            </div>
                            
                            <button type="button" class="btn primary full-width" onclick="cartManager.placeOrder()">
                                <i class="fas fa-credit-card"></i>
                                Place Order - ${utils.formatCurrency(total)}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Add payment method change listener
        const paymentMethodSelect = modal.querySelector('#paymentMethod');
        paymentMethodSelect.addEventListener('change', (e) => {
            this.showPaymentDetails(e.target.value, modal);
        });

        return modal;
    }

    showPaymentDetails(paymentMethod, modal) {
        const paymentDetails = modal.querySelector('#paymentDetails');
        
        switch (paymentMethod) {
            case 'mobile_money':
                paymentDetails.innerHTML = `
                    <div class="form-group">
                        <label for="mobileProvider">Mobile Money Provider</label>
                        <select id="mobileProvider" required>
                            <option value="">Select Provider</option>
                            <option value="mpesa">M-Pesa (Vodacom)</option>
                            <option value="tigo_pesa">Tigo Pesa</option>
                            <option value="airtel_money">Airtel Money</option>
                            <option value="halopesa">HaloPesa</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="mobileNumber">Mobile Money Number</label>
                        <input type="tel" id="mobileNumber" placeholder="e.g., 0754123456" required>
                    </div>
                `;
                paymentDetails.style.display = 'block';
                break;
                
            case 'bank_transfer':
                paymentDetails.innerHTML = `
                    <div class="payment-info">
                        <p><strong>Bank Transfer Details:</strong></p>
                        <p>You will receive bank details after placing your order.</p>
                        <p>Please transfer the exact amount and send proof of payment.</p>
                    </div>
                `;
                paymentDetails.style.display = 'block';
                break;
                
            case 'cash_on_delivery':
                paymentDetails.innerHTML = `
                    <div class="payment-info">
                        <p><strong>Cash on Delivery:</strong></p>
                        <p>Pay with cash when your order is delivered.</p>
                        <p>Please have the exact amount ready.</p>
                    </div>
                `;
                paymentDetails.style.display = 'block';
                break;
                
            default:
                paymentDetails.style.display = 'none';
                break;
        }
    }

    async placeOrder() {
        const form = document.getElementById('checkoutForm');
        const submitBtn = document.querySelector('#checkoutModal .btn.primary');
        
        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }

        const orderData = this.collectOrderData(form);
        
        if (!orderData) {
            return;
        }

        try {
            utils.showLoading(submitBtn, true);
            
            // Create order document
            const order = {
                orderId: this.generateOrderId(),
                customerId: authManager.currentUser.uid,
                customerName: authManager.currentUser.displayName,
                customerEmail: authManager.currentUser.email,
                items: appState.cart.map(item => ({
                    productId: item.productId,
                    title: item.title,
                    price: item.price,
                    quantity: item.quantity,
                    sellerId: item.sellerId,
                    sellerName: item.sellerName,
                    deliveryFee: item.deliveryFee,
                    subtotal: (item.price + item.deliveryFee) * item.quantity
                })),
                delivery: {
                    name: orderData.deliveryName,
                    phone: orderData.deliveryPhone,
                    region: orderData.deliveryRegion,
                    address: orderData.deliveryAddress
                },
                payment: {
                    method: orderData.paymentMethod,
                    details: orderData.paymentDetails,
                    status: 'pending'
                },
                totals: {
                    subtotal: this.calculateTotal(),
                    total: this.calculateTotal()
                },
                status: ORDER_STATUS.PENDING,
                notes: orderData.orderNotes,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            };

            // Save order to Firestore
            const orderRef = await db.collection(COLLECTIONS.ORDERS).add(order);
            
            // Update user stats
            await db.collection(COLLECTIONS.USERS).doc(authManager.currentUser.uid).update({
                'stats.totalOrders': firebase.firestore.FieldValue.increment(1),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            // Clear cart
            appState.cart = [];
            this.saveCart();
            updateCartCount();
            
            // Close modals
            document.getElementById('checkoutModal').remove();
            this.closeCartModal();
            
            // Show success message
            utils.showNotification('Order placed successfully!', 'success');
            
            // Show order confirmation
            this.showOrderConfirmation(orderRef.id, order);
            
        } catch (error) {
            console.error('Error placing order:', error);
            utils.showNotification('Error placing order. Please try again.', 'error');
        } finally {
            utils.showLoading(submitBtn, false);
        }
    }

    collectOrderData(form) {
        const formData = new FormData(form);
        const paymentMethod = document.getElementById('paymentMethod').value;
        
        let paymentDetails = {};
        
        switch (paymentMethod) {
            case 'mobile_money':
                const provider = document.getElementById('mobileProvider')?.value;
                const number = document.getElementById('mobileNumber')?.value;
                
                if (!provider || !number) {
                    utils.showNotification('Please fill in mobile money details', 'warning');
                    return null;
                }
                
                paymentDetails = { provider, number };
                break;
                
            case 'bank_transfer':
                paymentDetails = { type: 'bank_transfer' };
                break;
                
            case 'cash_on_delivery':
                paymentDetails = { type: 'cash_on_delivery' };
                break;
        }

        return {
            deliveryName: document.getElementById('deliveryName').value.trim(),
            deliveryPhone: document.getElementById('deliveryPhone').value.trim(),
            deliveryRegion: document.getElementById('deliveryRegion').value,
            deliveryAddress: document.getElementById('deliveryAddress').value.trim(),
            orderNotes: document.getElementById('orderNotes').value.trim(),
            paymentMethod: paymentMethod,
            paymentDetails: paymentDetails
        };
    }

    generateOrderId() {
        const timestamp = Date.now().toString(36);
        const randomStr = Math.random().toString(36).substr(2, 5);
        return `TZO${timestamp}${randomStr}`.toUpperCase();
    }

    showOrderConfirmation(orderId, orderData) {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Order Confirmed!</h3>
                    <button class="close-modal" onclick="this.closest('.modal').remove(); document.body.style.overflow = '';">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                
                <div class="modal-body">
                    <div class="order-confirmation">
                        <div class="confirmation-icon">
                            <i class="fas fa-check-circle"></i>
                        </div>
                        
                        <h4>Thank you for your order!</h4>
                        <p>Your order has been placed successfully and is being processed.</p>
                        
                        <div class="order-details">
                            <div class="detail-row">
                                <strong>Order ID:</strong> ${orderData.orderId}
                            </div>
                            <div class="detail-row">
                                <strong>Total:</strong> ${utils.formatCurrency(orderData.totals.total)}
                            </div>
                            <div class="detail-row">
                                <strong>Payment Method:</strong> ${this.getPaymentMethodLabel(orderData.payment.method)}
                            </div>
                            <div class="detail-row">
                                <strong>Delivery Address:</strong> ${orderData.delivery.address}, ${orderData.delivery.region}
                            </div>
                        </div>
                        
                        <div class="confirmation-actions">
                            <button class="btn primary" onclick="this.closest('.modal').remove(); document.body.style.overflow = '';">
                                Continue Shopping
                            </button>
                            <button class="btn secondary" onclick="authManager.showOrders()">
                                View My Orders
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        modal.classList.add('active');
    }

    getPaymentMethodLabel(method) {
        const labels = {
            'cash_on_delivery': 'Cash on Delivery',
            'mobile_money': 'Mobile Money',
            'bank_transfer': 'Bank Transfer'
        };
        return labels[method] || method;
    }

    clearCart() {
        appState.cart = [];
        this.saveCart();
        this.updateCartDisplay();
        updateCartCount();
    }
}

// Cart and checkout styles
const cartStyles = `
    .empty-cart {
        text-align: center;
        padding: 3rem 1rem;
        color: var(--gray-500);
    }

    .empty-cart i {
        font-size: 3rem;
        margin-bottom: 1rem;
        color: var(--gray-400);
    }

    .cart-item {
        display: flex;
        gap: 1rem;
        padding: 1rem;
        border-bottom: 1px solid var(--gray-200);
        align-items: flex-start;
    }

    .cart-item:last-child {
        border-bottom: none;
    }

    .cart-item-image {
        width: 80px;
        height: 80px;
        object-fit: cover;
        border-radius: 0.5rem;
        flex-shrink: 0;
    }

    .cart-item-info {
        flex: 1;
    }

    .cart-item-title {
        font-weight: 600;
        margin-bottom: 0.25rem;
        color: var(--gray-900);
    }

    .cart-item-seller {
        font-size: 0.875rem;
        color: var(--gray-600);
        margin-bottom: 0.25rem;
    }

    .cart-item-price {
        font-weight: 600;
        color: var(--primary-color);
        margin-bottom: 0.25rem;
    }

    .cart-item-delivery {
        font-size: 0.75rem;
        color: var(--success-color);
        margin-bottom: 0.5rem;
    }

    .cart-item-total {
        font-weight: 700;
        color: var(--gray-900);
        text-align: right;
    }

    .checkout-container {
        display: grid;
        grid-template-columns: 1fr 400px;
        gap: 2rem;
    }

    .checkout-form h4,
    .checkout-summary h4 {
        margin-bottom: 1rem;
        color: var(--gray-900);
        border-bottom: 1px solid var(--gray-200);
        padding-bottom: 0.5rem;
    }

    .order-items {
        max-height: 300px;
        overflow-y: auto;
        margin-bottom: 1rem;
    }

    .order-item {
        display: flex;
        gap: 0.75rem;
        padding: 0.75rem 0;
        border-bottom: 1px solid var(--gray-100);
        align-items: center;
    }

    .order-item:last-child {
        border-bottom: none;
    }

    .order-item-image {
        width: 50px;
        height: 50px;
        object-fit: cover;
        border-radius: 0.25rem;
        flex-shrink: 0;
    }

    .order-item-info {
        flex: 1;
    }

    .order-item-title {
        font-size: 0.875rem;
        font-weight: 500;
        margin-bottom: 0.125rem;
    }

    .order-item-seller {
        font-size: 0.75rem;
        color: var(--gray-600);
        margin-bottom: 0.125rem;
    }

    .order-item-price {
        font-size: 0.75rem;
        color: var(--gray-700);
    }

    .order-item-delivery {
        font-size: 0.75rem;
        color: var(--success-color);
    }

    .order-item-total {
        font-size: 0.875rem;
        font-weight: 600;
        color: var(--gray-900);
    }

    .order-totals {
        border-top: 1px solid var(--gray-200);
        padding-top: 1rem;
        margin-bottom: 1.5rem;
    }

    .total-line {
        display: flex;
        justify-content: space-between;
        margin-bottom: 0.5rem;
    }

    .total-line.final {
        font-size: 1.125rem;
        border-top: 1px solid var(--gray-200);
        padding-top: 0.5rem;
        margin-top: 0.5rem;
    }

    .payment-info {
        background-color: var(--gray-50);
        padding: 1rem;
        border-radius: 0.5rem;
        font-size: 0.875rem;
        color: var(--gray-700);
    }

    .payment-info p {
        margin-bottom: 0.5rem;
    }

    .payment-info p:last-child {
        margin-bottom: 0;
    }

    .order-confirmation {
        text-align: center;
        padding: 2rem 1rem;
    }

    .confirmation-icon {
        font-size: 4rem;
        color: var(--success-color);
        margin-bottom: 1rem;
    }

    .order-confirmation h4 {
        color: var(--gray-900);
        margin-bottom: 0.5rem;
    }

    .order-confirmation p {
        color: var(--gray-600);
        margin-bottom: 2rem;
    }

    .order-details {
        background-color: var(--gray-50);
        padding: 1.5rem;
        border-radius: 0.5rem;
        margin-bottom: 2rem;
        text-align: left;
    }

    .detail-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 0.5rem;
        font-size: 0.875rem;
    }

    .detail-row:last-child {
        margin-bottom: 0;
    }

    .confirmation-actions {
        display: flex;
        gap: 1rem;
        justify-content: center;
    }

    @media (max-width: 768px) {
        .checkout-container {
            grid-template-columns: 1fr;
        }

        .cart-item {
            flex-direction: column;
            align-items: stretch;
        }

        .cart-item-image {
            width: 100%;
            height: 150px;
        }

        .confirmation-actions {
            flex-direction: column;
        }
    }
`;

// Add cart styles to document
const cartStyleSheet = document.createElement('style');
cartStyleSheet.textContent = cartStyles;
document.head.appendChild(cartStyleSheet);

// Initialize cart manager
export let cartManager;

document.addEventListener('DOMContentLoaded', () => {
    cartManager = new CartManager();
    window.cartManager = cartManager;
});

console.log('Shopping cart and ordering system loaded successfully');

