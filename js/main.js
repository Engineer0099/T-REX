import { productsManager } from "./products.js";
import { utils, appState } from "./firebase-config.js";
// Main Application Controller for Tanzania Marketplace

class MainApp {
    constructor() {
        this.searchInput = document.getElementById('searchInput');
        this.searchBtn = document.querySelector('.search-btn');
        this.applyFiltersBtn = document.getElementById('applyFilters');
        this.clearFiltersBtn = document.getElementById('clearFilters');
        
        this.initializeEventListeners();
        this.initializeFilters();
        this.setupMobileMenu();
    }

    initializeEventListeners() {
        // Search functionality
        this.searchBtn.addEventListener('click', () => {
            this.performSearch();
        });

        this.searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.performSearch();
            }
        });

        // Debounced search as user types
        this.searchInput.addEventListener('input', 
            utils.debounce(() => {
                if (this.searchInput.value.length >= 3 || this.searchInput.value.length === 0) {
                    this.performSearch();
                }
            }, 500)
        );

        // Filter buttons
        this.applyFiltersBtn.addEventListener('click', () => {
            this.applyFilters();
        });

        this.clearFiltersBtn.addEventListener('click', () => {
            this.clearFilters();
        });

        // Filter inputs - apply filters on change
        document.getElementById('regionFilter').addEventListener('change', () => {
            this.applyFilters();
        });

        document.getElementById('categoryFilter').addEventListener('change', () => {
            this.applyFilters();
        });

        document.getElementById('sortBy').addEventListener('change', () => {
            this.applyFilters();
        });

        // Price filters - apply on blur or enter
        document.getElementById('priceMin').addEventListener('blur', () => {
            this.applyFilters();
        });

        document.getElementById('priceMax').addEventListener('blur', () => {
            this.applyFilters();
        });

        document.getElementById('priceMin').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.applyFilters();
            }
        });

        document.getElementById('priceMax').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.applyFilters();
            }
        });

        // Window resize handler for responsive design
        window.addEventListener('resize', utils.debounce(() => {
            this.handleResize();
        }, 250));

        // Scroll handler for infinite loading (future feature)
        window.addEventListener('scroll', utils.debounce(() => {
            this.handleScroll();
        }, 100));
    }

    initializeFilters() {
        // Set default filter values
        appState.filters = {
            region: '',
            category: '',
            priceMin: '',
            priceMax: '',
            sortBy: 'newest',
            query: ''
        };

        // Load saved filters from localStorage
        const savedFilters = localStorage.getItem('marketplace_filters');
        if (savedFilters) {
            try {
                const filters = JSON.parse(savedFilters);
                appState.filters = { ...appState.filters, ...filters };
                this.updateFilterUI();
            } catch (error) {
                console.error('Error loading saved filters:', error);
            }
        }
    }

    updateFilterUI() {
        document.getElementById('regionFilter').value = appState.filters.region;
        document.getElementById('categoryFilter').value = appState.filters.category;
        document.getElementById('priceMin').value = appState.filters.priceMin;
        document.getElementById('priceMax').value = appState.filters.priceMax;
        document.getElementById('sortBy').value = appState.filters.sortBy;
        this.searchInput.value = appState.filters.query;
    }

    performSearch() {
        const query = this.searchInput.value.trim();
        appState.filters.query = query;
        
        if (productsManager) {
            productsManager.searchProducts(query);
        }
        
        this.saveFilters();
        this.updateURL();
    }

    applyFilters() {
        // Collect filter values
        const filters = {
            region: document.getElementById('regionFilter').value,
            category: document.getElementById('categoryFilter').value,
            priceMin: document.getElementById('priceMin').value,
            priceMax: document.getElementById('priceMax').value,
            sortBy: document.getElementById('sortBy').value,
            query: this.searchInput.value.trim()
        };

        // Validate price range
        if (filters.priceMin && filters.priceMax) {
            const min = parseFloat(filters.priceMin);
            const max = parseFloat(filters.priceMax);
            
            if (min > max) {
                utils.showNotification('Minimum price cannot be greater than maximum price', 'warning');
                return;
            }
        }

        // Update app state
        appState.filters = filters;

        // Apply filters to products
        if (productsManager) {
            productsManager.filterProducts(filters);
        }

        this.saveFilters();
        this.updateURL();
        
        // Show filter applied notification
        const activeFiltersCount = this.getActiveFiltersCount();
        if (activeFiltersCount > 0) {
            utils.showNotification(`${activeFiltersCount} filter(s) applied`, 'info');
        }
    }

    clearFilters() {
        // Reset all filters
        appState.filters = {
            region: '',
            category: '',
            priceMin: '',
            priceMax: '',
            sortBy: 'newest',
            query: ''
        };

        // Update UI
        this.updateFilterUI();

        // Apply cleared filters
        if (productsManager) {
            productsManager.filterProducts(appState.filters);
        }

        this.saveFilters();
        this.updateURL();
        
        utils.showNotification('Filters cleared', 'info');
    }

    getActiveFiltersCount() {
        let count = 0;
        
        if (appState.filters.region) count++;
        if (appState.filters.category) count++;
        if (appState.filters.priceMin) count++;
        if (appState.filters.priceMax) count++;
        if (appState.filters.query) count++;
        if (appState.filters.sortBy !== 'newest') count++;
        
        return count;
    }

    saveFilters() {
        localStorage.setItem('marketplace_filters', JSON.stringify(appState.filters));
    }

    updateURL() {
        // Update URL with current filters (without page reload)
        const params = new URLSearchParams();
        
        Object.entries(appState.filters).forEach(([key, value]) => {
            if (value) {
                params.set(key, value);
            }
        });

        const newURL = `${window.location.pathname}${params.toString() ? '?' + params.toString() : ''}`;
        window.history.replaceState({}, '', newURL);
    }

    loadFiltersFromURL() {
        // Load filters from URL parameters
        const params = new URLSearchParams(window.location.search);
        
        const urlFilters = {};
        params.forEach((value, key) => {
            if (appState.filters.hasOwnProperty(key)) {
                urlFilters[key] = value;
            }
        });

        if (Object.keys(urlFilters).length > 0) {
            appState.filters = { ...appState.filters, ...urlFilters };
            this.updateFilterUI();
            
            // Apply filters after products are loaded
            setTimeout(() => {
                if (productsManager) {
                    productsManager.filterProducts(appState.filters);
                }
            }, 1000);
        }
    }

    setupMobileMenu() {
        // Mobile menu toggle
        const mobileMenuBtn = document.createElement('button');
        mobileMenuBtn.className = 'mobile-menu-btn';
        mobileMenuBtn.innerHTML = '<i class="fas fa-bars"></i>';
        mobileMenuBtn.style.display = 'none';
        
        // Add to navigation
        const navActions = document.querySelector('.nav-actions');
        navActions.insertBefore(mobileMenuBtn, navActions.firstChild);

        // Mobile menu functionality
        const mobileMenu = document.getElementById('mobileMenu');
        const closeMobileMenu = document.getElementById('closeMobileMenu');

        mobileMenuBtn.addEventListener('click', () => {
            mobileMenu.classList.add('active');
            document.body.style.overflow = 'hidden';
        });

        closeMobileMenu.addEventListener('click', () => {
            mobileMenu.classList.remove('active');
            document.body.style.overflow = '';
        });

        // Close mobile menu when clicking outside
        mobileMenu.addEventListener('click', (e) => {
            if (e.target === mobileMenu) {
                mobileMenu.classList.remove('active');
                document.body.style.overflow = '';
            }
        });

        // Show/hide mobile menu button based on screen size
        this.handleResize();
    }

    handleResize() {
        const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
        const navSearch = document.querySelector('.nav-search');
        
        if (window.innerWidth <= 768) {
            mobileMenuBtn.style.display = 'flex';
            // Adjust search bar for mobile
            if (navSearch) {
                navSearch.style.order = '3';
            }
        } else {
            mobileMenuBtn.style.display = 'none';
            // Reset search bar order
            if (navSearch) {
                navSearch.style.order = '';
            }
        }
    }

    handleScroll() {
        // Future: Implement infinite scroll for products
        const scrollPosition = window.innerHeight + window.scrollY;
        const documentHeight = document.documentElement.offsetHeight;
        
        // If user scrolled to bottom 90%
        if (scrollPosition >= documentHeight * 0.9) {
            // Load more products (future feature)
            // this.loadMoreProducts();
        }
    }

    // Utility methods for other components
    showLoadingOverlay(show = true) {
        let overlay = document.getElementById('loadingOverlay');
        
        if (show) {
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.id = 'loadingOverlay';
                overlay.className = 'loading-overlay';
                overlay.innerHTML = `
                    <div class="loading-content">
                        <div class="loading-spinner">
                            <i class="fas fa-spinner fa-spin"></i>
                        </div>
                        <p>Loading...</p>
                    </div>
                `;
                document.body.appendChild(overlay);
            }
            overlay.style.display = 'flex';
        } else {
            if (overlay) {
                overlay.style.display = 'none';
            }
        }
    }

    // Analytics and tracking (future feature)
    trackEvent(eventName, eventData = {}) {
        // Future: Implement analytics tracking
        console.log('Event tracked:', eventName, eventData);
    }

    // Error handling
    handleError(error, context = '') {
        console.error(`Error in ${context}:`, error);
        
        // Show user-friendly error message
        let errorMessage = 'Something went wrong. Please try again.';
        
        if (error.code === 'permission-denied') {
            errorMessage = 'You don\'t have permission to perform this action.';
        } else if (error.code === 'network-request-failed') {
            errorMessage = 'Network error. Please check your connection.';
        } else if (error.code === 'quota-exceeded') {
            errorMessage = 'Storage quota exceeded. Please try again later.';
        }
        
        utils.showNotification(errorMessage, 'error');
    }

    // Initialize app
    init() {
        console.log('Tanzania Marketplace initialized');
        
        // Load filters from URL
        this.loadFiltersFromURL();
        
        // Set up error handling
        window.addEventListener('error', (e) => {
            this.handleError(e.error, 'Global error handler');
        });

        window.addEventListener('unhandledrejection', (e) => {
            this.handleError(e.reason, 'Unhandled promise rejection');
        });

        // Track page load
        this.trackEvent('page_load', {
            page: 'home',
            timestamp: new Date().toISOString()
        });
    }
}

// Additional utility functions
const appUtils = {
    // Format numbers with commas
    formatNumber: (num) => {
        return new Intl.NumberFormat('en-US').format(num);
    },

    // Truncate text
    truncateText: (text, maxLength = 100) => {
        if (text.length <= maxLength) return text;
        return text.substr(0, maxLength) + '...';
    },

    // Generate random ID
    generateId: () => {
        return Math.random().toString(36).substr(2, 9);
    },

    // Check if user is online
    isOnline: () => {
        return navigator.onLine;
    },

    // Copy text to clipboard
    copyToClipboard: async (text) => {
        try {
            await navigator.clipboard.writeText(text);
            utils.showNotification('Copied to clipboard!', 'success');
        } catch (error) {
            console.error('Failed to copy to clipboard:', error);
            utils.showNotification('Failed to copy to clipboard', 'error');
        }
    },

    // Share content (Web Share API)
    shareContent: async (title, text, url) => {
        if (navigator.share) {
            try {
                await navigator.share({ title, text, url });
            } catch (error) {
                console.error('Error sharing:', error);
            }
        } else {
            // Fallback: copy URL to clipboard
            appUtils.copyToClipboard(url);
        }
    },

    // Get user's location (with permission)
    getUserLocation: () => {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error('Geolocation is not supported'));
                return;
            }

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    resolve({
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude
                    });
                },
                (error) => {
                    reject(error);
                },
                {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 300000 // 5 minutes
                }
            );
        });
    }
};

// Mobile-specific styles
const mobileStyles = `
    .mobile-menu-btn {
        display: none;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        background: none;
        border: 1px solid var(--gray-300);
        border-radius: var(--radius-lg);
        color: var(--gray-700);
        cursor: pointer;
        transition: all var(--transition-fast);
    }

    .mobile-menu-btn:hover {
        background-color: var(--gray-50);
        border-color: var(--gray-400);
    }

    .loading-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: var(--z-modal);
    }

    .loading-content {
        background-color: var(--white);
        padding: 2rem;
        border-radius: var(--radius-xl);
        text-align: center;
        box-shadow: var(--shadow-xl);
    }

    .loading-content .loading-spinner {
        margin-bottom: 1rem;
    }

    .loading-content .loading-spinner i {
        font-size: 2rem;
        color: var(--primary-color);
    }

    @media (max-width: 768px) {
        .nav-container {
            padding: var(--spacing-3) var(--spacing-4);
        }

        .nav-search {
            margin: 0;
            max-width: none;
        }

        .nav-actions .nav-btn span {
            display: none;
        }

        .nav-actions .nav-btn {
            padding: var(--spacing-2);
            min-width: 40px;
        }

        .filters-container {
            grid-template-columns: 1fr;
            gap: var(--spacing-3);
        }

        .filter-group {
            margin-bottom: 0;
        }

        .products-header {
            flex-direction: column;
            align-items: stretch;
            gap: var(--spacing-3);
        }

        .view-toggle {
            justify-content: center;
        }
    }

    @media (max-width: 480px) {
        .nav-brand h1 {
            font-size: var(--font-size-lg);
        }

        .search-container {
            flex-direction: column;
        }

        .search-container input {
            border-radius: var(--radius-lg);
            margin-bottom: var(--spacing-2);
        }

        .search-btn {
            border-radius: var(--radius-lg);
            border: 1px solid var(--primary-color);
        }

        .products-grid {
            grid-template-columns: 1fr;
            gap: var(--spacing-4);
        }
    }
`;

// Add mobile styles to document
const mobileStyleSheet = document.createElement('style');
mobileStyleSheet.textContent = mobileStyles;
document.head.appendChild(mobileStyleSheet);

// Initialize main app
let mainApp;

document.addEventListener('DOMContentLoaded', () => {
    mainApp = new MainApp();
    mainApp.init();
});

// Service Worker registration (for PWA features - future)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        // Future: Register service worker for offline functionality
        // navigator.serviceWorker.register('/sw.js');
    });
}

// Online/offline status handling
window.addEventListener('online', () => {
    utils.showNotification('Connection restored', 'success');
});

window.addEventListener('offline', () => {
    utils.showNotification('You are offline. Some features may not work.', 'warning');
});

console.log('Main application controller loaded successfully');

