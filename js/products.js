// import { db, storage} from "./firebase-config.js";
import { appState, db, utils, COLLECTIONS, TANZANIA_REGIONS, PRODUCT_CATEGORIES} from "./firebase-config.js";
import { authManager } from "./auth.js";
import { cartManager } from "./cart.js";

// Products Management System for Tanzania Marketplace

class ProductsManager {
    constructor() {
        this.products = [];
        this.filteredProducts = [];
        this.currentPage = 1;
        this.productsPerPage = 12;
        this.isLoading = false;
        
        this.productsGrid = document.getElementById('productsGrid');
        this.loadingSpinner = document.getElementById('loadingSpinner');
        this.noProducts = document.getElementById('noProducts');
        this.addProductModal = document.getElementById('addProductModal');
        this.productModal = document.getElementById('productModal');
        this.showFiltersBtn = document.getElementById('showFilters');
        this.filtersContainer = document.querySelector('.filters-container');

        // Toggle filters visibility on small screens
        this.showFiltersBtn.addEventListener('click', () => {
            if (this.filtersContainer.style.display === 'none' || !this.filtersContainer.style.display) {
                this.filtersContainer.style.display = 'grid';
            } else {
                this.filtersContainer.style.display = 'none';
            }
        });

         // Close filters when clicking outside
         document.addEventListener('click', (e) => {
            if (!this.filtersContainer.contains(e.target) && e.target !== this.showFiltersBtn) {
                if (window.innerWidth < 768) { // Only for small screens
                    this.filtersContainer.style.display = 'none';
                }
            }
        });

         // Adjust filters display on window resize
         window.addEventListener('resize', () => {
            if (window.innerWidth >= 768) {
                this.filtersContainer.style.display = 'grid';
            } else {
                this.filtersContainer.style.display = 'none';
            }
        });

         // Initial display setting based on screen size
         if (window.innerWidth >= 768) {
            this.filtersContainer.style.display = 'grid';
        } else {
            this.filtersContainer.style.display = 'none';
        }
         
        
        this.initializeEventListeners();
        this.loadProducts();
    }

    initializeEventListeners() {
        // Sell button
        document.getElementById('sellBtn').addEventListener('click', () => {
            authManager.requireSeller(() => {
                this.openAddProductModal();
            });
        });

        // Add product modal
        document.getElementById('closeAddProductModal').addEventListener('click', () => {
            this.closeAddProductModal();
        });

        // Product modal
        document.getElementById('closeProductModal').addEventListener('click', () => {
            this.closeProductModal();
        });

        // Add product form
        document.getElementById('addProductForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAddProduct();
        });

        // Image upload preview
        document.getElementById('productImages').addEventListener('change', (e) => {
            this.handleImagePreview(e.target.files);
        });

        // View toggle
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.toggleView(e.target.dataset.view);
            });
        });

        // Click outside modals to close
        this.addProductModal.addEventListener('click', (e) => {
            if (e.target === this.addProductModal) {
                this.closeAddProductModal();
            }
        });

        this.productModal.addEventListener('click', (e) => {
            if (e.target === this.productModal) {
                this.closeProductModal();
            }
        });
    }

    async loadProducts() {
        if (this.isLoading) return;
        
        this.isLoading = true;
        this.showLoading(true);

        try {
            const productsRef = db.collection(COLLECTIONS.PRODUCTS)
                .where('isActive', '==', true)
                .orderBy('createdAt', 'desc')
                .limit(50);

            const snapshot = await productsRef.get();
            
            this.products = [];
            
            for (const doc of snapshot.docs) {
                const productData = doc.data();
                
                // Get seller information
                const sellerDoc = await db.collection(COLLECTIONS.USERS).doc(productData.sellerId).get();
                const sellerData = sellerDoc.exists ? sellerDoc.data() : null;
                
                this.products.push({
                    id: doc.id,
                    ...productData,
                    seller: sellerData
                });
            }

            this.filteredProducts = [...this.products];
            this.renderProducts();
            
        } catch (error) {
            console.error('Error loading products:', error);
            utils.showNotification('Error loading products', 'error');
        } finally {
            this.isLoading = false;
            this.showLoading(false);
        }
    }

    renderProducts() {
        if (this.filteredProducts.length === 0) {
            this.productsGrid.innerHTML = '';
            this.noProducts.style.display = 'flex';
            return;
        }

        this.noProducts.style.display = 'none';
        
        const productsToShow = this.filteredProducts.slice(0, this.currentPage * this.productsPerPage);

        
        this.productsGrid.innerHTML = productsToShow.map(product => 
            this.createProductCard(product)
        ).join('');

        // Add event listeners to product cards
        this.addProductCardListeners();
    }

    createProductCard(product) {
        const timeAgo = utils.getTimeAgo(product.createdAt.toDate());
        const formattedPrice = utils.formatCurrency(product.price);
        const deliveryText = product.deliveryFee > 0 ? 
            `Delivery: ${utils.formatCurrency(product.deliveryFee)}` : 
            'Free Delivery';

        return `
            <div class="product-card" data-product-id="${product.id}">
                <div class="product-images">
                    ${this.createImageCarousel(product.images, product.id)}
                </div>
                
                <div class="product-info">
                    <div class="product-seller">
                        <img src="${product.seller?.photoURL || 'https://via.placeholder.com/32x32?text=👤'}" 
                             alt="${product.seller?.displayName || 'Seller'}" 
                             class="seller-avatar">
                        <div class="seller-info">
                            <div class="seller-name">${product.seller?.displayName || 'Unknown Seller'}</div>
                            <div class="product-time">${timeAgo}</div>
                        </div>
                    </div>
                    
                    <h3 class="product-title">${product.title}</h3>
                    <p class="product-description">${product.description}</p>
                    
                    <div class="product-footer">
                        <div class="product-pricing">
                            <div class="product-price">${formattedPrice}</div>
                            <div class="delivery-info">${deliveryText}</div>
                        </div>
                        
                        <button class="add-to-cart-btn" data-product-id="${product.id}">
                            <i class="fas fa-cart-plus"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    createImageCarousel(images, productId) {
        if (!images || images.length === 0) {
            return `
                <div class="image-carousel">
                    <img src="https://via.placeholder.com/300x200?text=No+Image" 
                         alt="No image" class="product-image">
                </div>
            `;
        }

        if (images.length === 1) {
            return `
                <div class="image-carousel">
                    <img src="${images[0]}" alt="Product image" class="product-image">
                </div>
            `;
        }

        return `
            <div class="image-carousel" data-carousel-id="${productId}">
                <div class="carousel-container" style="transform: translateX(0%)">
                    ${images.map(image => `
                        <div class="carousel-slide">
                            <img src="${image}" class="images" alt="Product image">
                        </div>
                    `).join('')}
                </div>
                
                <button class="carousel-btn prev" onclick="productsManager.prevImage('${productId}')">
                    <i class="fas fa-chevron-left"></i>
                </button>
                
                <button class="carousel-btn next" onclick="productsManager.nextImage('${productId}')">
                    <i class="fas fa-chevron-right"></i>
                </button>
                
                <div class="carousel-nav">
                    ${images.map((_, index) => `
                        <div class="carousel-dot ${index === 0 ? 'active' : ''}" 
                             onclick="productsManager.goToImage('${productId}', ${index})"></div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    addProductCardListeners() {
        // Product card clicks
        document.querySelectorAll('.product-card').forEach(card => {
            card.addEventListener('click', (e) => {
                // Don't open modal if clicking on buttons
                if (e.target.closest('.add-to-cart-btn') || 
                    e.target.closest('.carousel-btn') || 
                    e.target.closest('.carousel-dot')) {
                    return;
                }
                
                const productId = card.dataset.productId;
                this.openProductModal(productId);
            });
        });

        // Add to cart buttons
        document.querySelectorAll('.add-to-cart-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const productId = btn.dataset.productId;
                cartManager.addToCart(productId);
            });
        });
    }

    prevImage(productId) {
        const carousel = document.querySelector(`[data-carousel-id="${productId}"]`);
        if (!carousel) return;

        const container = carousel.querySelector('.carousel-container');
        const slides = carousel.querySelectorAll('.carousel-slide');
        const dots = carousel.querySelectorAll('.carousel-dot');
        
        let currentIndex = 0;
        dots.forEach((dot, index) => {
            if (dot.classList.contains('active')) {
                currentIndex = index;
            }
        });

        const newIndex = currentIndex > 0 ? currentIndex - 1 : slides.length - 1;
        this.goToImage(productId, newIndex);
    }

    nextImage(productId) {
        const carousel = document.querySelector(`[data-carousel-id="${productId}"]`);
        if (!carousel) return;

        const container = carousel.querySelector('.carousel-container');
        const slides = carousel.querySelectorAll('.carousel-slide');
        const dots = carousel.querySelectorAll('.carousel-dot');
        
        let currentIndex = 0;
        dots.forEach((dot, index) => {
            if (dot.classList.contains('active')) {
                currentIndex = index;
            }
        });

        const newIndex = currentIndex < slides.length - 1 ? currentIndex + 1 : 0;
        this.goToImage(productId, newIndex);
    }

    goToImage(productId, index) {
        const carousel = document.querySelector(`[data-carousel-id="${productId}"]`);
        if (!carousel) return;

        const container = carousel.querySelector('.carousel-container');
        const dots = carousel.querySelectorAll('.carousel-dot');
        
        // Update transform
        container.style.transform = `translateX(-${index * 100}%)`;
        
        // Update dots
        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === index);
        });
    }

    async openProductModal(productId) {
        const product = this.products.find(p => p.id === productId);
        if (!product) return;

        const modalBody = document.getElementById('productModalBody');
        const formattedPrice = utils.formatCurrency(product.price);
        const timeAgo = utils.getTimeAgo(product.createdAt.toDate());
        const deliveryText = product.deliveryFee > 0 ? 
            `Delivery: ${utils.formatCurrency(product.deliveryFee)}` : 
            'Free Delivery';

        modalBody.innerHTML = `
            <div class="product-detail">
                <div class="product-detail-images">
                    ${this.createImageCarousel(product.images, `modal-${product.id}`)}
                </div>
                
                <div class="product-detail-info">
                    <div class="product-seller">
                        <img src="${product.seller?.photoURL || 'https://via.placeholder.com/40x40?text=👤'}" 
                             alt="${product.seller?.displayName || 'Seller'}" 
                             class="seller-avatar">
                        <div class="seller-info">
                            <div class="seller-name">${product.seller?.displayName || 'Unknown Seller'}</div>
                            <div class="seller-rating">
                                <i class="fas fa-star"></i>
                                ${product.seller?.stats?.rating || 0} (${product.seller?.stats?.reviewCount || 0} reviews)
                            </div>
                            <div class="product-time">Posted ${timeAgo}</div>
                        </div>
                    </div>
                    
                    <h2 class="product-title">${product.title}</h2>
                    <div class="product-price">${formattedPrice}</div>
                    <div class="delivery-info">${deliveryText}</div>
                    
                    <div class="product-description">
                        <h4>Description</h4>
                        <p>${product.description}</p>
                    </div>
                    
                    <div class="product-details">
                        <div class="detail-item">
                            <strong>Category:</strong> ${PRODUCT_CATEGORIES.find(c => c.value === product.category)?.label || product.category}
                        </div>
                        <div class="detail-item">
                            <strong>Region:</strong> ${TANZANIA_REGIONS.find(r => r.value === product.region)?.label || product.region}
                        </div>
                        <div class="detail-item">
                            <strong>Condition:</strong> ${product.condition || 'Not specified'}
                        </div>
                    </div>
                    
                    <div class="product-actions">
                        <button class="btn primary" onclick="cartManager.addToCart('${product.id}')">
                            <i class="fas fa-cart-plus"></i> Add to Cart
                        </button>
                        <button class="btn secondary" onclick="productsManager.contactSeller('${product.sellerId}')">
                            <i class="fas fa-message"></i> Contact Seller
                        </button>
                    </div>
                </div>
            </div>
        `;

        this.productModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    closeProductModal() {
        this.productModal.classList.remove('active');
        document.body.style.overflow = '';
    }

    contactSeller(sellerId) {
        utils.showNotification('Contact seller feature coming soon!', 'info');
    }

    openAddProductModal() {
        this.addProductModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    closeAddProductModal() {
        this.addProductModal.classList.remove('active');
        document.body.style.overflow = '';
        this.resetAddProductForm();
    }

    resetAddProductForm() {
        document.getElementById('addProductForm').reset();
        document.getElementById('imagePreview').innerHTML = '';
    }

    handleImagePreview(files) {
        const preview = document.getElementById('imagePreview');
        preview.innerHTML = '';

        if (files.length > 5) {
            utils.showNotification('Maximum 5 images allowed', 'warning');
            return;
        }

        Array.from(files).forEach((file, index) => {
            if (!file.type.startsWith('image/')) {
                utils.showNotification('Please select only image files', 'warning');
                return;
            }

            const reader = new FileReader();
            reader.onload = (e) => {
                const previewItem = document.createElement('div');
                previewItem.className = 'preview-item';
                previewItem.innerHTML = `
                    <img src="${e.target.result}" alt="Preview">
                    <button type="button" class="remove-image" onclick="this.parentElement.remove()">
                        <i class="fas fa-times"></i>
                    </button>
                `;
                preview.appendChild(previewItem);
            };
            reader.readAsDataURL(file);
        });
    }

    async handleAddProduct() {
        const form = document.getElementById('addProductForm');
        const submitBtn = form.querySelector('button[type="submit"]');
        
        const title = document.getElementById('productTitle').value;
        // title = title.trim();
        const description = document.getElementById('productDescription').value;
        // description = description.trim();
        const price = parseFloat(document.getElementById('productPrice').value);
        const category = document.getElementById('productCategory').value;
        const region = document.getElementById('productRegion').value;
        const deliveryFee = parseFloat(document.getElementById('deliveryFee').value) || 0;
        const images = document.getElementById('productImages').files;

        if (!this.validateProductForm(title, description, price, category, region, images)) {
            return;
        }

        try {
            utils.showLoading(submitBtn, true);

            // Upload images
            const imageUrls = await this.uploadProductImages(images);
            // const imageUrls = ['https://via.placeholder.com/300', 'https://via.placeholder.com/300'];

            // Create product document
            const productData = {
                title,
                description,
                price,
                category,
                region,
                deliveryFee,
                images: imageUrls,
                sellerId: authManager.currentUser.uid,
                sellerName: authManager.currentUser.displayName,
                isActive: true,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
                views: 0,
                likes: 0,
                condition: 'new' // Default condition
            };

            await db.collection(COLLECTIONS.PRODUCTS).add(productData);
            
            // Update seller stats
            await db.collection(COLLECTIONS.USERS).doc(authManager.currentUser.uid).update({
                'stats.totalProducts': firebase.firestore.FieldValue.increment(1),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            utils.showNotification('Product added successfully!', 'success');
            this.closeAddProductModal();
            this.loadProducts(); // Reload products

        } catch (error) {
            console.error('Error adding product:', error);
            utils.showNotification('Error adding product. Please try again.', 'error');
        } finally {
            utils.showLoading(submitBtn, false);
        }
    }

    async uploadProductImages(files) {
  try {
    const fileArray = Array.from(files);
    const uploadPromises = fileArray.map(file => 
      storage.createFile(
        '68b30820001b59cdc7d7', // your bucket ID
        file,
        ['*'], // read permissions (everyone)
        ['*']  // write permissions (everyone)
      )
    );

    const uploadedFiles = await Promise.all(uploadPromises);
    
    // Each file object contains $id and $permissions; you can get URL via storage.getFileView
    const urls = uploadedFiles.map(f => storage.getFileView('68b30b4a00050af2f607', f.$id));
    return urls;
    
  } catch (error) {
    console.error("Error uploading images:", error);
    throw error;
  }
}


    validateProductForm(title, description, price, category, region, images) {
        if (!title || title.length < 3) {
            utils.showNotification('Product title must be at least 3 characters', 'warning');
            return false;
        }

        if (!description || description.length < 10) {
            utils.showNotification('Product description must be at least 10 characters', 'warning');
            return false;
        }

        if (!price || price <= 0) {
            utils.showNotification('Please enter a valid price', 'warning');
            return false;
        }

        if (!category) {
            utils.showNotification('Please select a category', 'warning');
            return false;
        }

        if (!region) {
            utils.showNotification('Please select a region', 'warning');
            return false;
        }

        if (!images || images.length === 0) {
            utils.showNotification('Please select at least one image', 'warning');
            return false;
        }

        if (images.length > 5) {
            utils.showNotification('Maximum 5 images allowed', 'warning');
            return false;
        }

        return true;
    }

    toggleView(view) {
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        
        document.querySelector(`[data-view="${view}"]`).classList.add('active');
        
        if (view === 'list') {
            this.productsGrid.classList.add('list-view');
        } else {
            this.productsGrid.classList.remove('list-view');
        }
    }

    showLoading(show) {
        if (show) {
            this.loadingSpinner.style.display = 'flex';
            this.productsGrid.style.display = 'none';
        } else {
            this.loadingSpinner.style.display = 'none';
            this.productsGrid.style.display = 'grid';
        }
    }

    // Filter and search methods
    filterProducts(filters) {
        this.filteredProducts = this.products.filter(product => {
            // Region filter
            if (filters.region && product.region !== filters.region) {
                return false;
            }

            // Category filter
            if (filters.category && product.category !== filters.category) {
                return false;
            }

            // Price range filter
            if (filters.priceMin && product.price < parseFloat(filters.priceMin)) {
                return false;
            }

            if (filters.priceMax && product.price > parseFloat(filters.priceMax)) {
                return false;
            }

            // Search query
            if (filters.query) {
                const query = filters.query.toLowerCase();
                const searchText = `${product.title} ${product.description} ${product.sellerName}`.toLowerCase();
                if (!searchText.includes(query)) {
                    return false;
                }
            }

            return true;
        });

        // Apply sorting
        this.sortProducts(filters.sortBy || 'newest');
        this.renderProducts();
    }

    sortProducts(sortBy) {
        switch (sortBy) {
            case 'newest':
                this.filteredProducts.sort((a, b) => b.createdAt.toDate() - a.createdAt.toDate());
                break;
            case 'oldest':
                this.filteredProducts.sort((a, b) => a.createdAt.toDate() - b.createdAt.toDate());
                break;
            case 'price-low':
                this.filteredProducts.sort((a, b) => a.price - b.price);
                break;
            case 'price-high':
                this.filteredProducts.sort((a, b) => b.price - a.price);
                break;
            case 'popular':
                this.filteredProducts.sort((a, b) => (b.views || 0) - (a.views || 0));
                break;
        }
    }

    searchProducts(query) {
        const filters = {
            ...appState.filters,
            query: query
        };
        this.filterProducts(filters);
    }
}

// Product detail modal styles
const productDetailStyles = `
    .product-detail {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 2rem;
    }

    .product-detail-images {
        position: sticky;
        top: 0;
        align-self: start;
        max-width: 100%;
        border-radius: 0.5rem;
        overflow: hidden;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        background-color: #fff;
        
    }

    .product-detail-info {
        padding: 1rem 0;
    }

    .product-detail .product-seller {
        margin-bottom: 1.5rem;
        padding-bottom: 1rem;
        border-bottom: 1px solid var(--gray-200);
    }

    .seller-rating {
        color: var(--warning-color);
        font-size: 0.875rem;
        margin-top: 0.25rem;
    }

    .product-detail .product-title {
        font-size: 1.5rem;
        margin-bottom: 1rem;
    }

    .product-detail .product-price {
        font-size: 2rem;
        font-weight: 700;
        color: var(--primary-color);
        margin-bottom: 0.5rem;
    }

    .product-description {
        margin: 1.5rem 0;
    }

    .product-description h4 {
        margin-bottom: 0.5rem;
        color: var(--gray-900);
    }

    .product-details {
        background-color: var(--gray-50);
        padding: 1rem;
        border-radius: 0.5rem;
        margin: 1.5rem 0;
    }

    .detail-item {
        margin-bottom: 0.5rem;
        font-size: 0.875rem;
    }

    .product-actions {
        display: flex;
        gap: 1rem;
        margin-top: 2rem;
    }

    .product-actions .btn {
        flex: 1;
    }

    .list-view {
        grid-template-columns: 1fr !important;
    }

    .list-view .product-card {
        display: flex;
        align-items: center;
        padding: 1rem;
    }

    .list-view .product-images {
        width: 150px;
        height: 100px;
        flex-shrink: 0;
        margin-right: 1rem;
    }

    .list-view .product-info {
        flex: 1;
    }

    @media (max-width: 768px) {
        .product-detail {
            grid-template-columns: 1fr;
            gap: 1rem;
        }

        .product-actions {
            flex-direction: column;
        }
    }
`;

// Add product detail styles to document
const productStyleSheet = document.createElement('style');
productStyleSheet.textContent = productDetailStyles;
document.head.appendChild(productStyleSheet);

// Initialize products manager
export let productsManager;

document.addEventListener('DOMContentLoaded', () => {
    productsManager = new ProductsManager();
    window.productsManager = productsManager;
});

console.log('Products management system loaded successfully');

