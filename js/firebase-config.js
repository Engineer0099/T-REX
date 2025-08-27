// Firebase Configuration
const firebaseConfig = { 
    apiKey: "AIzaSyDveJUDC3aVtGE56RBUlIaYABDz-WTlpKU",
    authDomain: "chat-c6846.firebaseapp.com",
    databaseURL: "https://chat-c6846-default-rtdb.firebaseio.com",
    projectId: "chat-c6846",
    storageBucket: "chat-c6846.firebasestorage.app",
    messagingSenderId: "676282167142",
    appId: "1:676282167142:web:1b9f69f74f96e9f70a22a7",
    measurementId: "G-S2SL8SM9QG"// additional
};


// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = firebase.auth();
export const db = firebase.firestore();
export const storage = firebase.storage();

// Firestore collections
export const COLLECTIONS = {
    USERS: 'users',
    PRODUCTS: 'products',
    ORDERS: 'orders',
    SELLER_APPLICATIONS: 'seller_applications',
    CATEGORIES: 'categories'
};

// User roles
export const USER_ROLES = {
    BUYER: 'buyer',
    SELLER: 'seller',
    ADMIN: 'admin'
};

// Seller status
export const SELLER_STATUS = {
    PENDING: 'pending',
    APPROVED: 'approved',
    REJECTED: 'rejected',
    SUSPENDED: 'suspended'
};

// Order status
export const ORDER_STATUS = {
    PENDING: 'pending',
    CONFIRMED: 'confirmed',
    SHIPPED: 'shipped',
    DELIVERED: 'delivered',
    CANCELLED: 'cancelled'
};

// Tanzania regions
const TANZANIA_REGIONS = [
    { value: 'dar-es-salaam', label: 'Dar es Salaam' },
    { value: 'arusha', label: 'Arusha' },
    { value: 'mwanza', label: 'Mwanza' },
    { value: 'dodoma', label: 'Dodoma' },
    { value: 'mbeya', label: 'Mbeya' },
    { value: 'morogoro', label: 'Morogoro' },
    { value: 'tanga', label: 'Tanga' },
    { value: 'zanzibar', label: 'Zanzibar' },
    { value: 'kilimanjaro', label: 'Kilimanjaro' },
    { value: 'pwani', label: 'Pwani' },
    { value: 'mtwara', label: 'Mtwara' },
    { value: 'ruvuma', label: 'Ruvuma' },
    { value: 'iringa', label: 'Iringa' },
    { value: 'singida', label: 'Singida' },
    { value: 'tabora', label: 'Tabora' },
    { value: 'rukwa', label: 'Rukwa' },
    { value: 'kigoma', label: 'Kigoma' },
    { value: 'shinyanga', label: 'Shinyanga' },
    { value: 'kagera', label: 'Kagera' },
    { value: 'manyara', label: 'Manyara' },
    { value: 'lindi', label: 'Lindi' },
    { value: 'katavi', label: 'Katavi' },
    { value: 'njombe', label: 'Njombe' },
    { value: 'simiyu', label: 'Simiyu' },
    { value: 'songwe', label: 'Songwe' },
    { value: 'geita', label: 'Geita' }
];

// Product categories
const PRODUCT_CATEGORIES = [
    { value: 'electronics', label: 'Electronics', icon: 'fas fa-laptop' },
    { value: 'fashion', label: 'Fashion & Clothing', icon: 'fas fa-tshirt' },
    { value: 'home', label: 'Home & Garden', icon: 'fas fa-home' },
    { value: 'vehicles', label: 'Vehicles', icon: 'fas fa-car' },
    { value: 'books', label: 'Books & Education', icon: 'fas fa-book' },
    { value: 'sports', label: 'Sports & Recreation', icon: 'fas fa-football-ball' },
    { value: 'health', label: 'Health & Beauty', icon: 'fas fa-heart' },
    { value: 'food', label: 'Food & Beverages', icon: 'fas fa-utensils' },
    { value: 'tools', label: 'Tools & Hardware', icon: 'fas fa-tools' },
    { value: 'toys', label: 'Toys & Games', icon: 'fas fa-gamepad' },
    { value: 'music', label: 'Music & Instruments', icon: 'fas fa-music' },
    { value: 'art', label: 'Art & Crafts', icon: 'fas fa-palette' }
];

// Utility functions
export const utils = {
    // Generate unique user ID
    generateUserId: () => {
        const timestamp = Date.now().toString(36);
        const randomStr = Math.random().toString(36).substr(2, 5);
        return `TZ${timestamp}${randomStr}`.toUpperCase();
    },

    // Format currency
    formatCurrency: (amount) => {
        return new Intl.NumberFormat('sw-TZ', {
            style: 'currency',
            currency: 'TZS',
            minimumFractionDigits: 0
        }).format(amount).replace('TZS', 'TSh');
    },

    // Format date
    formatDate: (date) => {
        return new Intl.DateTimeFormat('en-TZ', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }).format(date);
    },

    // Get time ago
    getTimeAgo: (date) => {
        const now = new Date();
        const diffInSeconds = Math.floor((now - date) / 1000);
        
        if (diffInSeconds < 60) return 'Just now';
        if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`;
        if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`;
        if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)} days ago`;
        if (diffInSeconds < 31536000) return `${Math.floor(diffInSeconds / 2592000)} months ago`;
        return `${Math.floor(diffInSeconds / 31536000)} years ago`;
    },

    // Validate email
    validateEmail: (email) => {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    },

    // Validate phone number (Tanzania format)
    validatePhone: (phone) => {
        const re = /^(\+255|0)[67]\d{8}$/;
        return re.test(phone.replace(/\s/g, ''));
    },

    // Show notification
    showNotification: (message, type = 'info') => {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <i class="fas ${type === 'success' ? 'fa-check-circle' : 
                           type === 'error' ? 'fa-exclamation-circle' : 
                           type === 'warning' ? 'fa-exclamation-triangle' : 'fa-info-circle'}"></i>
            <span>${message}</span>
            <button class="close-notification" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        document.body.appendChild(notification);
        
        // Auto remove after 5 seconds
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, 5000);
    },

    // Show loading
    showLoading: (element, show = true) => {
        if (show) {
            element.classList.add('loading');
            element.disabled = true;
        } else {
            element.classList.remove('loading');
            element.disabled = false;
        }
    },

    // Debounce function
    debounce: (func, wait) => {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
};

// Global state management
export const appState = {
    currentUser: null,
    cart: JSON.parse(localStorage.getItem('cart')) || [],
    filters: {
        region: '',
        category: '',
        priceMin: '',
        priceMax: '',
        sortBy: 'newest'
    },
    products: [],
    loading: false
};

// Save cart to localStorage
export const saveCart = () => {
    localStorage.setItem('cart', JSON.stringify(appState.cart));
    updateCartCount();
};

// Update cart count in UI
export const updateCartCount = () => {
    const cartCount = document.getElementById('cartCount');
    if (cartCount) {
        cartCount.textContent = appState.cart.reduce((total, item) => total + item.quantity, 0);
    }
};

// Initialize cart count on page load
document.addEventListener('DOMContentLoaded', updateCartCount);

console.log('Firebase configuration loaded successfully');
console.log('Available regions:', TANZANIA_REGIONS.length);
console.log('Available categories:', PRODUCT_CATEGORIES.length);

