import {db , utils, COLLECTIONS, SELLER_STATUS} from "./firebase-config.js";
import { authManager } from "./auth.js";


// Seller Registration and Management System for Tanzania Marketplace

export class SellerManager {
    constructor() {
        this.sellerModal = document.getElementById('sellerModal');
        this.sellerForm = document.getElementById('sellerForm');
        
        this.initializeEventListeners();
    }

    initializeEventListeners() {
        // Close seller modal
        document.getElementById('closeSellerModal').addEventListener('click', () => {
            this.closeSellerModal();
        });

        // Seller form submission
        this.sellerForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleSellerApplication();
        });

        // Click outside modal to close
        this.sellerModal.addEventListener('click', (e) => {
            if (e.target === this.sellerModal) {
                this.closeSellerModal();
            }
        });
    }

    openSellerModal() {
        if (!authManager.isLoggedIn()) {
            authManager.openAuthModal();
            utils.showNotification('Please login to apply as a seller', 'warning');
            return;
        }

        // Check if user already has a pending or approved application
        this.checkExistingApplication();
    }

    async checkExistingApplication() {
        try {
            const userDoc = await db.collection(COLLECTIONS.USERS).doc(authManager.currentUser.uid).get();
            
            if (userDoc.exists) {
                const userData = userDoc.data();
                const sellerStatus = userData.sellerInfo?.status;
                
                switch (sellerStatus) {
                    case SELLER_STATUS.APPROVED:
                        utils.showNotification('You are already an approved seller!', 'info');
                        return;
                        
                    case SELLER_STATUS.PENDING:
                        this.showApplicationStatus('pending', userData.sellerInfo);
                        return;
                        
                    case SELLER_STATUS.REJECTED:
                        this.showApplicationStatus('rejected', userData.sellerInfo);
                        return;
                        
                    default:
                        // No application or can reapply
                        this.sellerModal.classList.add('active');
                        document.body.style.overflow = 'hidden';
                        break;
                }
            }
        } catch (error) {
            console.error('Error checking seller application:', error);
            utils.showNotification('Error checking application status', 'error');
        }
    }

    showApplicationStatus(status, sellerInfo) {
        const statusModal = this.createStatusModal(status, sellerInfo);
        document.body.appendChild(statusModal);
        statusModal.classList.add('active');
    }

    createStatusModal(status, sellerInfo) {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = 'sellerStatusModal';
        
        let statusContent = '';
        let statusIcon = '';
        let statusColor = '';
        
        switch (status) {
            case 'pending':
                statusIcon = 'fas fa-clock';
                statusColor = 'var(--warning-color)';
                statusContent = `
                    <h4>Application Under Review</h4>
                    <p>Your seller application is currently being reviewed by our team.</p>
                    <p>We will notify you via email once the review is complete.</p>
                    <div class="application-details">
                        <div class="detail-row">
                            <strong>Business Name:</strong> ${sellerInfo.businessName}
                        </div>
                        <div class="detail-row">
                            <strong>Business Type:</strong> ${sellerInfo.businessType}
                        </div>
                        <div class="detail-row">
                            <strong>Applied:</strong> ${utils.formatDate(sellerInfo?.appliedAt?.toDate?.())}
                        </div>
                    </div>
                `;
                break;
                
            case 'rejected':
                statusIcon = 'fas fa-times-circle';
                statusColor = 'var(--error-color)';
                statusContent = `
                    <h4>Application Rejected</h4>
                    <p>Unfortunately, your seller application was not approved.</p>
                    ${sellerInfo.rejectionReason ? `
                        <div class="rejection-reason">
                            <strong>Reason:</strong> ${sellerInfo.rejectionReason}
                        </div>
                    ` : ''}
                    <p>You can submit a new application with updated information.</p>
                `;
                break;
        }
        
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Seller Application Status</h3>
                    <button class="close-modal" onclick="this.closest('.modal').remove(); document.body.style.overflow = '';">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                
                <div class="modal-body">
                    <div class="status-content">
                        <div class="status-icon" style="color: ${statusColor};">
                            <i class="${statusIcon}"></i>
                        </div>
                        ${statusContent}
                        
                        <div class="status-actions">
                            ${status === 'rejected' ? `
                                <button class="btn primary" onclick="sellerManager.reapply()">
                                    Apply Again
                                </button>
                            ` : ''}
                            <button class="btn secondary" onclick="this.closest('.modal').remove(); document.body.style.overflow = '';">
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        return modal;
    }

    reapply() {
        document.getElementById('sellerStatusModal').remove();
        this.sellerModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    closeSellerModal() {
        this.sellerModal.classList.remove('active');
        document.body.style.overflow = '';
        this.resetSellerForm();
    }

    resetSellerForm() {
        this.sellerForm.reset();
    }

    async handleSellerApplication() {
        const businessName = document.getElementById('businessName').value.trim();
        const businessType = document.getElementById('businessType').value;
        const businessDescription = document.getElementById('businessDescription').value.trim();
        const businessAddress = document.getElementById('businessAddress').value.trim();
        const businessLicense = document.getElementById('businessLicense').value.trim();
        const submitBtn = this.sellerForm.querySelector('button[type="submit"]');

        if (!this.validateSellerForm(businessName, businessType, businessDescription, businessAddress)) {
            return;
        }

        try {
            utils.showLoading(submitBtn, true);

            // Create seller application data
            const applicationData = {
                userId: authManager.currentUser.uid,
                userEmail: authManager.currentUser.email,
                userName: authManager.currentUser.displayName,
                businessName: businessName,
                businessType: businessType,
                businessDescription: businessDescription,
                businessAddress: businessAddress,
                businessLicense: businessLicense,
                status: SELLER_STATUS.PENDING,
                appliedAt: firebase.firestore.FieldValue.serverTimestamp(),
                reviewedAt: null,
                reviewedBy: null,
                rejectionReason: null
            };

            // Save application to seller_applications collection
            await db.collection(COLLECTIONS.SELLER_APPLICATIONS).add(applicationData);

            // Update user document with seller info
            await db.collection(COLLECTIONS.USERS).doc(authManager.currentUser.uid).update({
                'sellerInfo.businessName': businessName,
                'sellerInfo.businessType': businessType,
                'sellerInfo.businessDescription': businessDescription,
                'sellerInfo.businessAddress': businessAddress,
                'sellerInfo.businessLicense': businessLicense,
                'sellerInfo.status': SELLER_STATUS.PENDING,
                'sellerInfo.appliedAt': firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            // Update current user data
            authManager.currentUser.sellerInfo = {
                ...authManager.currentUser.sellerInfo,
                businessName: businessName,
                businessType: businessType,
                businessDescription: businessDescription,
                businessAddress: businessAddress,
                businessLicense: businessLicense,
                status: SELLER_STATUS.PENDING,
                appliedAt: new Date()
            };

            utils.showNotification('Seller application submitted successfully!', 'success');
            this.closeSellerModal();

            // Show confirmation
            setTimeout(() => {
                this.showApplicationStatus('pending', authManager.currentUser.sellerInfo);
            }, 500);

        } catch (error) {
            console.error('Error submitting seller application:', error);
            utils.showNotification('Error submitting application. Please try again.', 'error');
        } finally {
            utils.showLoading(submitBtn, false);
        }
    }

    validateSellerForm(businessName, businessType, businessDescription, businessAddress) {
        if (!businessName || businessName.length < 2) {
            utils.showNotification('Business name must be at least 2 characters', 'warning');
            return false;
        }

        if (!businessType) {
            utils.showNotification('Please select a business type', 'warning');
            return false;
        }

        if (!businessDescription || businessDescription.length < 20) {
            utils.showNotification('Business description must be at least 20 characters', 'warning');
            return false;
        }

        if (!businessAddress || businessAddress.length < 10) {
            utils.showNotification('Business address must be at least 10 characters', 'warning');
            return false;
        }

        return true;
    }

    // Admin functions for managing seller applications
    async getSellerApplications() {
        if (!authManager.isAdmin()) {
            utils.showNotification('Access denied. Admin privileges required.', 'error');
            return [];
        }

        try {
            const snapshot = await db.collection(COLLECTIONS.SELLER_APPLICATIONS)
                .where('status', '==', SELLER_STATUS.PENDING)
                .orderBy('appliedAt', 'desc')
                .get();

            return snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
        } catch (error) {
            console.error('Error fetching seller applications:', error);
            return [];
        }
    }

    async approveSellerApplication(applicationId, userId) {
        if (!authManager.isAdmin()) {
            utils.showNotification('Access denied. Admin privileges required.', 'error');
            return;
        }

        try {
            // Update application status
            await db.collection(COLLECTIONS.SELLER_APPLICATIONS).doc(applicationId).update({
                status: SELLER_STATUS.APPROVED,
                reviewedAt: firebase.firestore.FieldValue.serverTimestamp(),
                reviewedBy: authManager.currentUser.uid
            });

            // Update user role and seller info
            await db.collection(COLLECTIONS.USERS).doc(userId).update({
                role: USER_ROLES.SELLER,
                'sellerInfo.status': SELLER_STATUS.APPROVED,
                'sellerInfo.approvedAt': firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            utils.showNotification('Seller application approved successfully!', 'success');
            
            // TODO: Send notification email to user
            
        } catch (error) {
            console.error('Error approving seller application:', error);
            utils.showNotification('Error approving application', 'error');
        }
    }

    async rejectSellerApplication(applicationId, userId, reason) {
        if (!authManager.isAdmin()) {
            utils.showNotification('Access denied. Admin privileges required.', 'error');
            return;
        }

        try {
            // Update application status
            await db.collection(COLLECTIONS.SELLER_APPLICATIONS).doc(applicationId).update({
                status: SELLER_STATUS.REJECTED,
                rejectionReason: reason,
                reviewedAt: firebase.firestore.FieldValue.serverTimestamp(),
                reviewedBy: authManager.currentUser.uid
            });

            // Update user seller info
            await db.collection(COLLECTIONS.USERS).doc(userId).update({
                'sellerInfo.status': SELLER_STATUS.REJECTED,
                'sellerInfo.rejectionReason': reason,
                'sellerInfo.rejectedAt': firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            utils.showNotification('Seller application rejected', 'info');
            
            // TODO: Send notification email to user
            
        } catch (error) {
            console.error('Error rejecting seller application:', error);
            utils.showNotification('Error rejecting application', 'error');
        }
    }

    // Seller dashboard functions
    async getSellerStats(sellerId) {
        try {
            const userDoc = await db.collection(COLLECTIONS.USERS).doc(sellerId).get();
            
            if (userDoc.exists) {
                return userDoc.data().stats || {
                    totalProducts: 0,
                    totalSales: 0,
                    totalOrders: 0,
                    rating: 0,
                    reviewCount: 0
                };
            }
            
            return null;
        } catch (error) {
            console.error('Error fetching seller stats:', error);
            return null;
        }
    }

    async getSellerProducts(sellerId) {
        try {
            const snapshot = await db.collection(COLLECTIONS.PRODUCTS)
                .where('sellerId', '==', sellerId)
                .orderBy('createdAt', 'desc')
                .get();

            return snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
        } catch (error) {
            console.error('Error fetching seller products:', error);
            return [];
        }
    }

    async getSellerOrders(sellerId) {
        try {
            const snapshot = await db.collection(COLLECTIONS.ORDERS)
                .where('items', 'array-contains-any', [{ sellerId: sellerId }])
                .orderBy('createdAt', 'desc')
                .get();

            return snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
        } catch (error) {
            console.error('Error fetching seller orders:', error);
            return [];
        }
    }

    showSellerDashboard() {
        if (!authManager.isSeller()) {
            utils.showNotification('Access denied. Seller privileges required.', 'error');
            return;
        }

        // Create and show seller dashboard modal
        const dashboardModal = this.createSellerDashboard();
        document.body.appendChild(dashboardModal);
        dashboardModal.classList.add('active');
        
        // Load dashboard data
        this.loadSellerDashboardData();
    }

    createSellerDashboard() {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = 'sellerDashboardModal';
        
        modal.innerHTML = `
            <div class="modal-content large">
                <div class="modal-header">
                    <h3>Seller Dashboard</h3>
                    <button class="close-modal" onclick="this.closest('.modal').remove(); document.body.style.overflow = '';">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                
                <div class="modal-body">
                    <div class="dashboard-container">
                        <div class="dashboard-nav">
                            <button class="dashboard-nav-btn active" data-tab="overview">
                                <i class="fas fa-chart-bar"></i> Overview
                            </button>
                            <button class="dashboard-nav-btn" data-tab="products">
                                <i class="fas fa-box"></i> My Products
                            </button>
                            <button class="dashboard-nav-btn" data-tab="orders">
                                <i class="fas fa-shopping-bag"></i> Orders
                            </button>
                            <button class="dashboard-nav-btn" data-tab="profile">
                                <i class="fas fa-user"></i> Profile
                            </button>
                        </div>
                        
                        <div class="dashboard-content">
                            <div class="dashboard-tab active" id="overview-tab">
                                <div class="stats-grid">
                                    <div class="stat-card">
                                        <div class="stat-icon">
                                            <i class="fas fa-box"></i>
                                        </div>
                                        <div class="stat-info">
                                            <div class="stat-value" id="totalProducts">-</div>
                                            <div class="stat-label">Total Products</div>
                                        </div>
                                    </div>
                                    
                                    <div class="stat-card">
                                        <div class="stat-icon">
                                            <i class="fas fa-shopping-bag"></i>
                                        </div>
                                        <div class="stat-info">
                                            <div class="stat-value" id="totalOrders">-</div>
                                            <div class="stat-label">Total Orders</div>
                                        </div>
                                    </div>
                                    
                                    <div class="stat-card">
                                        <div class="stat-icon">
                                            <i class="fas fa-money-bill-wave"></i>
                                        </div>
                                        <div class="stat-info">
                                            <div class="stat-value" id="totalSales">-</div>
                                            <div class="stat-label">Total Sales</div>
                                        </div>
                                    </div>
                                    
                                    <div class="stat-card">
                                        <div class="stat-icon">
                                            <i class="fas fa-star"></i>
                                        </div>
                                        <div class="stat-info">
                                            <div class="stat-value" id="sellerRating">-</div>
                                            <div class="stat-label">Rating</div>
                                        </div>
                                    </div>
                                </div>
                                
                                <div class="recent-activity">
                                    <h4>Recent Activity</h4>
                                    <div id="recentActivity">
                                        <div class="loading-spinner">
                                            <i class="fas fa-spinner fa-spin"></i>
                                            <p>Loading activity...</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="dashboard-tab" id="products-tab">
                                <div class="tab-header">
                                    <h4>My Products</h4>
                                    <button class="btn primary" onclick="productsManager.openAddProductModal()">
                                        <i class="fas fa-plus"></i> Add Product
                                    </button>
                                </div>
                                <div id="sellerProducts">
                                    <div class="loading-spinner">
                                        <i class="fas fa-spinner fa-spin"></i>
                                        <p>Loading products...</p>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="dashboard-tab" id="orders-tab">
                                <h4>Orders</h4>
                                <div id="sellerOrders">
                                    <div class="loading-spinner">
                                        <i class="fas fa-spinner fa-spin"></i>
                                        <p>Loading orders...</p>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="dashboard-tab" id="profile-tab">
                                <h4>Seller Profile</h4>
                                <div id="sellerProfile">
                                    <div class="loading-spinner">
                                        <i class="fas fa-spinner fa-spin"></i>
                                        <p>Loading profile...</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Add tab switching functionality
        modal.querySelectorAll('.dashboard-nav-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const tabId = btn.dataset.tab;
                this.switchDashboardTab(tabId);
            });
        });

        return modal;
    }

    switchDashboardTab(tabId) {
        // Update nav buttons
        document.querySelectorAll('.dashboard-nav-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');

        // Update tab content
        document.querySelectorAll('.dashboard-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        document.getElementById(`${tabId}-tab`).classList.add('active');
    }

    async loadSellerDashboardData() {
        const sellerId = authManager.currentUser.uid;
        
        try {
            // Load stats
            const stats = await this.getSellerStats(sellerId);
            if (stats) {
                document.getElementById('totalProducts').textContent = stats.totalProducts || 0;
                document.getElementById('totalOrders').textContent = stats.totalOrders || 0;
                document.getElementById('totalSales').textContent = utils.formatCurrency(stats.totalSales || 0);
                document.getElementById('sellerRating').textContent = `${stats.rating || 0}/5 (${stats.reviewCount || 0})`;
            }

            // Load products
            const products = await this.getSellerProducts(sellerId);
            this.renderSellerProducts(products);

            // Load orders
            const orders = await this.getSellerOrders(sellerId);
            this.renderSellerOrders(orders);

            // Load profile
            this.renderSellerProfile();

        } catch (error) {
            console.error('Error loading seller dashboard data:', error);
            utils.showNotification('Error loading dashboard data', 'error');
        }
    }

    renderSellerProducts(products) {
        const container = document.getElementById('sellerProducts');
        
        if (products.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-box-open"></i>
                    <p>No products yet</p>
                    <button class="btn primary" onclick="productsManager.openAddProductModal()">
                        Add Your First Product
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="products-table">
                ${products.map(product => `
                    <div class="product-row">
                        <img src="${product.images[0] || 'https://via.placeholder.com/60x60?text=No+Image'}" 
                             alt="${product.title}" class="product-thumb">
                        <div class="product-info">
                            <div class="product-title">${product.title}</div>
                            <div class="product-price">${utils.formatCurrency(product.price)}</div>
                        </div>
                        <div class="product-stats">
                            <div class="stat">Views: ${product.views || 0}</div>
                            <div class="stat">Likes: ${product.likes || 0}</div>
                        </div>
                        <div class="product-actions">
                            <button class="btn-icon" onclick="sellerManager.editProduct('${product.id}')" title="Edit">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn-icon" onclick="sellerManager.deleteProduct('${product.id}')" title="Delete">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    renderSellerOrders(orders) {
        const container = document.getElementById('sellerOrders');
        
        if (orders.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-shopping-bag"></i>
                    <p>No orders yet</p>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="orders-table">
                ${orders.map(order => `
                    <div class="order-row">
                        <div class="order-info">
                            <div class="order-id">#${order.orderId}</div>
                            <div class="order-date">${utils.formatDate(order?.createdAt?.toDate?.())}</div>
                        </div>
                        <div class="order-customer">
                            <div class="customer-name">${order.customerName}</div>
                            <div class="customer-email">${order.customerEmail}</div>
                        </div>
                        <div class="order-total">
                            ${utils.formatCurrency(order.totals.total)}
                        </div>
                        <div class="order-status">
                            <span class="status-badge ${order.status}">${order.status}</span>
                        </div>
                        <div class="order-actions">
                            <button class="btn-icon" onclick="sellerManager.viewOrder('${order.id}')" title="View">
                                <i class="fas fa-eye"></i>
                            </button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    renderSellerProfile() {
        const container = document.getElementById('sellerProfile');
        const user = authManager.currentUser;
        
        container.innerHTML = `
            <div class="profile-form">
                <div class="form-group">
                    <label>Business Name</label>
                    <input type="text" value="${user.sellerInfo?.businessName || ''}" readonly>
                </div>
                
                <div class="form-group">
                    <label>Business Type</label>
                    <input type="text" value="${user.sellerInfo?.businessType || ''}" readonly>
                </div>
                
                <div class="form-group">
                    <label>Business Description</label>
                    <textarea readonly>${user.sellerInfo?.businessDescription || ''}</textarea>
                </div>
                
                <div class="form-group">
                    <label>Business Address</label>
                    <textarea readonly>${user.sellerInfo?.businessAddress || ''}</textarea>
                </div>
                
                <div class="form-group">
                    <label>Status</label>
                    <span class="status-badge ${user.sellerInfo?.status}">${user.sellerInfo?.status || 'Unknown'}</span>
                </div>
                
                <div class="form-group">
                    <label>Member Since</label>
                    <input type="text" value="${utils.formatDate(user?.createdAt?.toDate?.())}" readonly>
                </div>
            </div>
        `;
    }

    editProduct(productId) {
        utils.showNotification('Edit product feature coming soon!', 'info');
    }

    async deleteProduct(productId) {
        if (!confirm('Are you sure you want to delete this product?')) {
            return;
        }

        try {
            await db.collection(COLLECTIONS.PRODUCTS).doc(productId).update({
                isActive: false,
                deletedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            utils.showNotification('Product deleted successfully', 'success');
            this.loadSellerDashboardData(); // Reload data
            
        } catch (error) {
            console.error('Error deleting product:', error);
            utils.showNotification('Error deleting product', 'error');
        }
    }

    viewOrder(orderId) {
        utils.showNotification('View order feature coming soon!', 'info');
    }
}

// Seller styles
const sellerStyles = `
    .status-content {
        text-align: center;
        padding: 2rem 1rem;
    }

    .status-icon {
        font-size: 4rem;
        margin-bottom: 1rem;
    }

    .status-content h4 {
        margin-bottom: 1rem;
        color: var(--gray-900);
    }

    .application-details {
        background-color: var(--gray-50);
        padding: 1.5rem;
        border-radius: 0.5rem;
        margin: 1.5rem 0;
        text-align: left;
    }

    .rejection-reason {
        background-color: rgba(239, 68, 68, 0.1);
        padding: 1rem;
        border-radius: 0.5rem;
        margin: 1rem 0;
        border-left: 4px solid var(--error-color);
    }

    .status-actions {
        display: flex;
        gap: 1rem;
        justify-content: center;
        margin-top: 2rem;
    }

    .dashboard-container {
        display: grid;
        grid-template-columns: 200px 1fr;
        gap: 2rem;
        min-height: 500px;
    }

    .dashboard-nav {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }

    .dashboard-nav-btn {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.75rem 1rem;
        background: none;
        border: 1px solid var(--gray-200);
        border-radius: 0.5rem;
        cursor: pointer;
        transition: all var(--transition-fast);
        text-align: left;
        font-size: 0.875rem;
    }

    .dashboard-nav-btn:hover {
        background-color: var(--gray-50);
        border-color: var(--gray-300);
    }

    .dashboard-nav-btn.active {
        background-color: var(--primary-color);
        color: var(--white);
        border-color: var(--primary-color);
    }

    .dashboard-content {
        position: relative;
    }

    .dashboard-tab {
        display: none;
    }

    .dashboard-tab.active {
        display: block;
    }

    .stats-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 1rem;
        margin-bottom: 2rem;
    }

    .stat-card {
        background-color: var(--white);
        border: 1px solid var(--gray-200);
        border-radius: 0.75rem;
        padding: 1.5rem;
        display: flex;
        align-items: center;
        gap: 1rem;
    }

    .stat-icon {
        width: 50px;
        height: 50px;
        background-color: var(--primary-color);
        color: var(--white);
        border-radius: 0.5rem;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.25rem;
    }

    .stat-value {
        font-size: 1.5rem;
        font-weight: 700;
        color: var(--gray-900);
    }

    .stat-label {
        font-size: 0.875rem;
        color: var(--gray-600);
    }

    .tab-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1.5rem;
    }

    .products-table,
    .orders-table {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }

    .product-row,
    .order-row {
        display: grid;
        grid-template-columns: auto 1fr auto auto;
        gap: 1rem;
        align-items: center;
        padding: 1rem;
        background-color: var(--white);
        border: 1px solid var(--gray-200);
        border-radius: 0.5rem;
    }

    .product-thumb {
        width: 60px;
        height: 60px;
        object-fit: cover;
        border-radius: 0.25rem;
    }

    .product-info {
        flex: 1;
    }

    .product-title {
        font-weight: 600;
        margin-bottom: 0.25rem;
    }

    .product-price {
        color: var(--primary-color);
        font-weight: 600;
    }

    .product-stats {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        font-size: 0.75rem;
        color: var(--gray-600);
    }

    .product-actions {
        display: flex;
        gap: 0.5rem;
    }

    .btn-icon {
        width: 32px;
        height: 32px;
        border: 1px solid var(--gray-300);
        background-color: var(--white);
        border-radius: 0.25rem;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all var(--transition-fast);
    }

    .btn-icon:hover {
        background-color: var(--gray-50);
        border-color: var(--gray-400);
    }

    .order-row {
        grid-template-columns: auto 1fr auto auto auto;
    }

    .order-id {
        font-weight: 600;
        font-family: monospace;
    }

    .order-date {
        font-size: 0.75rem;
        color: var(--gray-600);
    }

    .customer-name {
        font-weight: 500;
    }

    .customer-email {
        font-size: 0.75rem;
        color: var(--gray-600);
    }

    .order-total {
        font-weight: 600;
        color: var(--primary-color);
    }

    .status-badge {
        padding: 0.25rem 0.5rem;
        border-radius: 0.25rem;
        font-size: 0.75rem;
        font-weight: 500;
        text-transform: uppercase;
    }

    .status-badge.pending {
        background-color: rgba(251, 191, 36, 0.1);
        color: var(--warning-color);
    }

    .status-badge.approved {
        background-color: rgba(16, 185, 129, 0.1);
        color: var(--success-color);
    }

    .status-badge.rejected {
        background-color: rgba(239, 68, 68, 0.1);
        color: var(--error-color);
    }

    .empty-state {
        text-align: center;
        padding: 3rem 1rem;
        color: var(--gray-500);
    }

    .empty-state i {
        font-size: 3rem;
        margin-bottom: 1rem;
        color: var(--gray-400);
    }

    .profile-form {
        max-width: 500px;
    }

    .profile-form input,
    .profile-form textarea {
        background-color: var(--gray-50);
    }

    @media (max-width: 768px) {
        .dashboard-container {
            grid-template-columns: 1fr;
        }

        .dashboard-nav {
            flex-direction: row;
            overflow-x: auto;
        }

        .dashboard-nav-btn {
            white-space: nowrap;
        }

        .stats-grid {
            grid-template-columns: 1fr;
        }

        .product-row,
        .order-row {
            grid-template-columns: 1fr;
            gap: 0.5rem;
        }

        .tab-header {
            flex-direction: column;
            gap: 1rem;
            align-items: stretch;
        }
    }
`;

// Add seller styles to document
const sellerStyleSheet = document.createElement('style');
sellerStyleSheet.textContent = sellerStyles;
document.head.appendChild(sellerStyleSheet);

// Initialize seller manager
let sellerManager;

document.addEventListener('DOMContentLoaded', () => {
    sellerManager = new SellerManager();
    window.sellerManager = sellerManager;
});

console.log('Seller registration and management system loaded successfully');

