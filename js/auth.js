import {auth, db, utils, appState, saveCart, updateCartCount, COLLECTIONS, USER_ROLES, SELLER_STATUS} from "./firebase-config.js";

// Authentication System for Tanzania Marketplace

export class AuthManager {
    constructor() {
        this.currentUser = null;
        this.authModal = document.getElementById('authModal');
        this.loginForm = document.getElementById('loginForm');
        this.signupForm = document.getElementById('signupForm');
        this.loginBtn = document.getElementById('loginBtn');
        this.sellBtn = document.getElementById('sellBtn');
        
        this.initializeEventListeners();
        this.checkAuthState();
    }

    initializeEventListeners() {
        // Modal controls
        document.getElementById('closeAuthModal').addEventListener('click', () => {
            this.closeAuthModal();
        });

        // Form switching
        document.getElementById('showSignup').addEventListener('click', (e) => {
            e.preventDefault();
            this.showSignupForm();
        });

        document.getElementById('showLogin').addEventListener('click', (e) => {
            e.preventDefault();
            this.showLoginForm();
        });

        // Form submissions
        this.loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleLogin();
        });

        this.signupForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleSignup();
        });

        // Login button
        this.loginBtn.addEventListener('click', () => {
            if (this.currentUser) {
                this.showUserMenu();
            } else {
                this.openAuthModal();
            }
        });

        // Click outside modal to close
        this.authModal.addEventListener('click', (e) => {
            if (e.target === this.authModal) {
                this.closeAuthModal();
            }
        });
    }

    checkAuthState() {
        auth.onAuthStateChanged(async (user) => {
            if (user) {
                try {
                    // Get user data from Firestore
                    const userDoc = await db.collection(COLLECTIONS.USERS).doc(user.uid).get();
                    
                    if (userDoc.exists) {
                        this.currentUser = {
                            uid: user.uid,
                            email: user.email,
                            ...userDoc.data()
                        };
                        
                        appState.currentUser = this.currentUser;
                        this.updateUIForLoggedInUser();
                    } else {
                        // User document doesn't exist, create it
                        await this.createUserDocument(user);
                    }
                } catch (error) {
                    console.error('Error getting user data:', error);
                    utils.showNotification('Error loading user data', 'error');
                }
            } else {
                this.currentUser = null;
                appState.currentUser = null;
                this.updateUIForLoggedOutUser();
            }
        });
    }

    async createUserDocument(user) {
        try {
            const userData = {
                uid: user.uid,
                email: user.email,
                displayName: user.displayName || '',
                photoURL: user.photoURL || '',
                role: USER_ROLES.BUYER,
                userId: utils.generateUserId(),
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
                isActive: true,
                profile: {
                    phone: '',
                    region: '',
                    address: '',
                    bio: ''
                },
                sellerInfo: {
                    status: SELLER_STATUS.PENDING,
                    businessName: '',
                    businessType: '',
                    businessDescription: '',
                    businessAddress: '',
                    businessLicense: '',
                    appliedAt: null,
                    approvedAt: null,
                    rejectedAt: null
                },
                stats: {
                    totalOrders: 0,
                    totalSales: 0,
                    totalProducts: 0,
                    rating: 0,
                    reviewCount: 0
                }
            };

            await db.collection(COLLECTIONS.USERS).doc(user.uid).set(userData);
            
            this.currentUser = userData;
            appState.currentUser = this.currentUser;
            this.updateUIForLoggedInUser();
            
            utils.showNotification('Account created successfully!', 'success');
        } catch (error) {
            console.error('Error creating user document:', error);
            utils.showNotification('Error creating user profile', 'error');
        }
    }

    async handleLogin() {
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;
        const submitBtn = this.loginForm.querySelector('button[type="submit"]');

        if (!this.validateLoginForm(email, password)) {
            return;
        }

        try {
            utils.showLoading(submitBtn, true);
            
            const userCredential = await auth.signInWithEmailAndPassword(email, password);
            
            utils.showNotification('Login successful!', 'success');
            this.closeAuthModal();
            
        } catch (error) {
            console.error('Login error:', error);
            
            let errorMessage = 'Login failed. Please try again.';
            
            switch (error.code) {
                case 'auth/user-not-found':
                    errorMessage = 'No account found with this email address.';
                    break;
                case 'auth/wrong-password':
                    errorMessage = 'Incorrect password. Please try again.';
                    break;
                case 'auth/invalid-email':
                    errorMessage = 'Invalid email address format.';
                    break;
                case 'auth/user-disabled':
                    errorMessage = 'This account has been disabled.';
                    break;
                case 'auth/too-many-requests':
                    errorMessage = 'Too many failed attempts. Please try again later.';
                    break;
            }
            
            utils.showNotification(errorMessage, 'error');
        } finally {
            utils.showLoading(submitBtn, false);
        }
    }

    async handleSignup() {
        const name = document.getElementById('signupName').value.trim();
        const email = document.getElementById('signupEmail').value.trim();
        const phone = document.getElementById('signupPhone').value.trim();
        const region = document.getElementById('signupRegion').value;
        const password = document.getElementById('signupPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const submitBtn = this.signupForm.querySelector('button[type="submit"]');

        if (!this.validateSignupForm(name, email, phone, region, password, confirmPassword)) {
            return;
        }

        try {
            utils.showLoading(submitBtn, true);
            
            // Create user account
            const userCredential = await auth.createUserWithEmailAndPassword(email, password);
            const user = userCredential.user;
            
            // Update user profile
            await user.updateProfile({
                displayName: name
            });
            
            // Create user document in Firestore
            const userData = {
                uid: user.uid,
                email: email,
                displayName: name,
                photoURL: '',
                role: USER_ROLES.BUYER,
                userId: utils.generateUserId(),
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
                isActive: true,
                profile: {
                    phone: phone,
                    region: region,
                    address: '',
                    bio: ''
                },
                sellerInfo: {
                    status: SELLER_STATUS.PENDING,
                    businessName: '',
                    businessType: '',
                    businessDescription: '',
                    businessAddress: '',
                    businessLicense: '',
                    appliedAt: null,
                    approvedAt: null,
                    rejectedAt: null
                },
                stats: {
                    totalOrders: 0,
                    totalSales: 0,
                    totalProducts: 0,
                    rating: 0,
                    reviewCount: 0
                }
            };

            await db.collection(COLLECTIONS.USERS).doc(user.uid).set(userData);
            
            utils.showNotification('Account created successfully! Welcome to TZ Marketplace!', 'success');
            this.closeAuthModal();
            
        } catch (error) {
            console.error('Signup error:', error);
            
            let errorMessage = 'Account creation failed. Please try again.';
            
            switch (error.code) {
                case 'auth/email-already-in-use':
                    errorMessage = 'An account with this email already exists.';
                    break;
                case 'auth/invalid-email':
                    errorMessage = 'Invalid email address format.';
                    break;
                case 'auth/weak-password':
                    errorMessage = 'Password should be at least 6 characters long.';
                    break;
                case 'auth/operation-not-allowed':
                    errorMessage = 'Account creation is currently disabled.';
                    break;
            }
            
            utils.showNotification(errorMessage, 'error');
        } finally {
            utils.showLoading(submitBtn, false);
        }
    }

    validateLoginForm(email, password) {
        if (!email) {
            utils.showNotification('Please enter your email address', 'warning');
            return false;
        }

        if (!utils.validateEmail(email)) {
            utils.showNotification('Please enter a valid email address', 'warning');
            return false;
        }

        if (!password) {
            utils.showNotification('Please enter your password', 'warning');
            return false;
        }

        return true;
    }

    validateSignupForm(name, email, phone, region, password, confirmPassword) {
        if (!name || name.length < 2) {
            utils.showNotification('Please enter your full name (at least 2 characters)', 'warning');
            return false;
        }

        if (!email) {
            utils.showNotification('Please enter your email address', 'warning');
            return false;
        }

        if (!utils.validateEmail(email)) {
            utils.showNotification('Please enter a valid email address', 'warning');
            return false;
        }

        if (!phone) {
            utils.showNotification('Please enter your phone number', 'warning');
            return false;
        }

        if (!utils.validatePhone(phone)) {
            utils.showNotification('Please enter a valid Tanzanian phone number', 'warning');
            return false;
        }

        if (!region) {
            utils.showNotification('Please select your region', 'warning');
            return false;
        }

        if (!password || password.length < 6) {
            utils.showNotification('Password must be at least 6 characters long', 'warning');
            return false;
        }

        if (password !== confirmPassword) {
            utils.showNotification('Passwords do not match', 'warning');
            return false;
        }

        return true;
    }

    openAuthModal() {
        this.authModal.classList.add('active');
        this.showLoginForm();
        document.body.style.overflow = 'hidden';
    }

    closeAuthModal() {
        this.authModal.classList.remove('active');
        document.body.style.overflow = '';
        this.resetForms();
    }

    showLoginForm() {
        this.loginForm.style.display = 'block';
        this.signupForm.style.display = 'none';
        document.getElementById('authTitle').textContent = 'Login to Your Account';
    }

    showSignupForm() {
        this.loginForm.style.display = 'none';
        this.signupForm.style.display = 'block';
        document.getElementById('authTitle').textContent = 'Create New Account';
    }

    resetForms() {
        this.loginForm.reset();
        this.signupForm.reset();
    }

    updateUIForLoggedInUser() {
        if (!this.currentUser) return;

        // Update login button
        this.loginBtn.innerHTML = `
            <img src="${this.currentUser.photoURL || '../images/user-default.png'}" 
                 alt="Profile" class="seller-avatar" style="width: 24px; height: 24px;">
            <span>${this.currentUser.displayName || 'Profile'}</span>
        `;

        // Show sell button for sellers
        if (this.currentUser.role === USER_ROLES.SELLER && 
            this.currentUser.sellerInfo.status === SELLER_STATUS.APPROVED) {
            this.sellBtn.style.display = 'flex';
        }

        // Update cart with user context
        this.loadUserCart();
    }

    updateUIForLoggedOutUser() {
        // Reset login button
        this.loginBtn.innerHTML = `
            <i class="fas fa-user"></i>
            <span>Login</span>
        `;

        // Hide sell button
        this.sellBtn.style.display = 'none';

        // Clear user-specific data
        appState.cart = [];
        saveCart();
    }

    async loadUserCart() {
        if (!this.currentUser) return;

        try {
            // Load user's cart from Firestore or localStorage
            const savedCart = localStorage.getItem(`cart_${this.currentUser.uid}`);
            if (savedCart) {
                appState.cart = JSON.parse(savedCart);
                updateCartCount();
            }
        } catch (error) {
            console.error('Error loading user cart:', error);
        }
    }

    showUserMenu() {
        // Create user menu dropdown
        const existingMenu = document.querySelector('.user-menu');
        if (existingMenu) {
            existingMenu.remove();
            return;
        }

        const userMenu = document.createElement('div');
        userMenu.className = 'user-menu';
        userMenu.innerHTML = `
            <div class="user-menu-content">
                <div class="user-menu-header">
                    <img src="${this.currentUser.photoURL || '../images/user-default.png'}" 
                         alt="Profile" class="user-avatar">
                    <div class="user-info">
                        <div class="user-name">${this.currentUser.displayName}</div>
                        <div class="user-email">${this.currentUser.email}</div>
                        <div class="user-id">ID: ${this.currentUser.userId}</div>
                    </div>
                </div>
                <div class="user-menu-items">
                    <a href="#" class="user-menu-item" onclick="authManager.showProfile()">
                        <i class="fas fa-user"></i> My Profile
                    </a>
                    <a href="#" class="user-menu-item" onclick="authManager.showOrders()">
                        <i class="fas fa-shopping-bag"></i> My Orders
                    </a>
                    ${this.currentUser.role === USER_ROLES.SELLER ? `
                        <a href="#" class="user-menu-item" onclick="authManager.showSellerDashboard()">
                            <i class="fas fa-store"></i> Seller Dashboard
                        </a>
                    ` : `
                        <a href="#" class="user-menu-item" onclick="sellerManager.openSellerModal()">
                            <i class="fas fa-handshake"></i> Become a Seller
                        </a>
                    `}
                    <a href="#" class="user-menu-item" onclick="authManager.showSettings()">
                        <i class="fas fa-cog"></i> Settings
                    </a>
                    <hr>
                    <a href="#" class="user-menu-item logout" onclick="authManager.logout()">
                        <i class="fas fa-sign-out-alt"></i> Logout
                    </a>
                </div>
            </div>
        `;

        // Position menu
        const loginBtnRect = this.loginBtn.getBoundingClientRect();
        userMenu.style.position = 'fixed';
        userMenu.style.top = `${loginBtnRect.bottom + 10}px`;
        userMenu.style.right = `${window.innerWidth - loginBtnRect.right}px`;
        userMenu.style.zIndex = '1000';

        document.body.appendChild(userMenu);

        // Close menu when clicking outside
        setTimeout(() => {
            document.addEventListener('click', (e) => {
                if (!userMenu.contains(e.target) && e.target !== this.loginBtn) {
                    userMenu.remove();
                }
            }, { once: true });
        }, 100);
    }

    async logout() {
        try {
            // Save cart to user-specific storage
            if (this.currentUser) {
                localStorage.setItem(`cart_${this.currentUser.uid}`, JSON.stringify(appState.cart));
            }

            await auth.signOut();
            utils.showNotification('Logged out successfully', 'success');
            
            // Remove user menu if open
            const userMenu = document.querySelector('.user-menu');
            if (userMenu) {
                userMenu.remove();
            }
            
        } catch (error) {
            console.error('Logout error:', error);
            utils.showNotification('Error logging out', 'error');
        }
    }


    
    showProfile() {
        // Implementation for profile modal
        console.log('Show profile modal');
        utils.showNotification('Profile feature coming soon!', 'info');
        this.profileModal();
    }

    showOrders() {
        // Implementation for orders modal
        console.log('Show orders modal');
        utils.showNotification('Orders feature coming soon!', 'info');
    }

    showSellerDashboard() {
        // Implementation for seller dashboard
        console.log('Show seller dashboard');
        utils.showNotification('Seller dashboard coming soon!', 'info');
    }

    showSettings() {
        // Implementation for settings modal
        console.log('Show settings modal');
        utils.showNotification('Settings feature coming soon!', 'info');
    }

    // Profile modal
    profileModal() {
        // Create and show profile modal
        let existingModal = document.getElementById('profileModal');
        if (existingModal) {
            existingModal.style.display = 'block';
            return;
        }

        const modal = document.createElement('div');
        modal.id = 'profileModal';
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <span class="close" id="closeProfileModal">&times;</span>
                <h2>My Profile</h2>
                <p>Profile details and edit options will go here.</p>
            </div>
        `;
        document.body.appendChild(modal);
        this.profileModal = modal;
        document.getElementById('closeProfileModal').addEventListener('click', () => {
            this.profileModal.style.display = 'none';
        });

        // Close modal when clicking outside content
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.style.display = 'none';
            }
        });

        modal.style.display = 'block';
        
    }

    // Helper methods
    isLoggedIn() {
        return !!this.currentUser;
    }

    isSeller() {
        return this.currentUser && 
               this.currentUser.role === USER_ROLES.SELLER && 
               this.currentUser.sellerInfo.status === SELLER_STATUS.APPROVED;
    }

    isAdmin() {
        return this.currentUser && this.currentUser.role === USER_ROLES.ADMIN;
    }

    requireAuth(callback) {
        if (this.isLoggedIn()) {
            callback();
        } else {
            this.openAuthModal();
            utils.showNotification('Please login to continue', 'warning');
        }
    }

    requireSeller(callback) {
        if (this.isSeller()) {
            callback();
        } else if (this.isLoggedIn()) {
            utils.showNotification('You need to be an approved seller to perform this action', 'warning');
        } else {
            this.openAuthModal();
            utils.showNotification('Please login as a seller to continue', 'warning');
        }
    }
}

// User menu styles
const userMenuStyles = `
    .user-menu {
        background: #1e3a8a;
        border-radius: 12px;
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
        min-width: 280px;
        overflow: hidden;
        animation: slideUp 0.2s ease-out;
    }

    .user-menu-content {
        padding: 0;
    }

    .user-menu-header {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 16px;
        background: linear-gradient(135deg, var(--primary-color), var(--primary-dark));
        color: white;
    }

    .user-avatar {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        object-fit: cover;
        border: 2px solid rgba(255, 255, 255, 0.3);
    }

    .user-info {
        flex: 1;
    }

    .user-name {
        font-weight: 600;
        font-size: 14px;
        margin-bottom: 2px;
    }

    .user-email {
        font-size: 12px;
        opacity: 0.9;
        margin-bottom: 2px;
    }

    .user-id {
        font-size: 11px;
        opacity: 0.8;
        font-family: monospace;
    }

    .user-menu-items {
        padding: 8px 0;
    }

    .user-menu-item {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
        color: var(--gray-700);
        text-decoration: none;
        transition: background-color 0.15s ease;
        font-size: 14px;
    }

    .user-menu-item:hover {
        background-color: var(--gray-50);
        color: var(--gray-900);
    }

    .user-menu-item.logout {
        color: var(--error-color);
    }

    .user-menu-item.logout:hover {
        background-color: rgba(239, 68, 68, 0.1);
    }

    .user-menu hr {
        margin: 8px 0;
        border: none;
        border-top: 1px solid var(--gray-200);
    }
`;

// Add user menu styles to document
const styleSheet = document.createElement('style');
styleSheet.textContent = userMenuStyles;
document.head.appendChild(styleSheet);

// Initialize authentication manager
export let authManager;

document.addEventListener('DOMContentLoaded', () => {
    authManager = new AuthManager();
    window.authManager = authManager;
});

console.log('Authentication system loaded successfully');

