/**
 * MorphX Modern Toast Notification System
 * A modern, flexible toast notification system with various styles and animations
 * 
 * @author MorphX Team
 * @version 1.0.0
 */

class MorphxToast {
    constructor(options = {}) {
        // Default configuration
        this.config = {
            position: options.position || 'top-right', // top-right, top-left, top-center, bottom-right, bottom-left, bottom-center
            duration: options.duration || 5000, // Duration in ms
            maxToasts: options.maxToasts || 5, // Maximum number of toasts to show at once
            theme: options.theme || 'default', // default, outline, icon-bg, dark, light
            animation: options.animation || 'slide-in-right', // fade-in, slide-in-right, slide-in-left, slide-in-up, slide-in-down, bounce-in
            pauseOnHover: options.pauseOnHover !== undefined ? options.pauseOnHover : true,
            showProgress: options.showProgress !== undefined ? options.showProgress : true,
            showCloseButton: options.showCloseButton !== undefined ? options.showCloseButton : true,
            newestOnTop: options.newestOnTop !== undefined ? options.newestOnTop : true,
            escapeHTML: options.escapeHTML !== undefined ? options.escapeHTML : true,
            onShow: options.onShow || null, // Callback when toast is shown
            onClose: options.onClose || null, // Callback when toast is closed
        };

        // Initialize containers map
        this.containers = new Map();
        
        // Active toasts tracking
        this.activeToasts = [];
        
        // Initialize the container
        this._initializeContainer();
    }

    /**
     * Initialize the toast container
     * @private
     */
    _initializeContainer() {
        const positions = ['top-right', 'top-left', 'top-center', 'bottom-right', 'bottom-left', 'bottom-center'];
        
        positions.forEach(position => {
            if (!document.querySelector(`.toast-container.${position}`)) {
                const container = document.createElement('div');
                container.className = `toast-container ${position}`;
                document.body.appendChild(container);
                this.containers.set(position, container);
            } else {
                this.containers.set(position, document.querySelector(`.toast-container.${position}`));
            }
        });
    }

    /**
     * Create a new toast notification
     * @private
     * @param {Object} options - Toast options
     * @returns {HTMLElement} The created toast element
     */
    _createToast(options) {
        const { 
            type = 'default', 
            title = '', 
            message = '', 
            icon = this._getIconForType(type),
            position = this.config.position,
            duration = this.config.duration,
            theme = this.config.theme,
            animation = this.config.animation,
            showProgress = this.config.showProgress,
            showCloseButton = this.config.showCloseButton,
            escapeHTML = this.config.escapeHTML,
            onClick = null,
            onClose = null
        } = options;

        // Create toast element
        const toast = document.createElement('div');
        toast.className = `toast ${type} ${animation} ${theme !== 'default' ? 'toast-' + theme : ''}`;
        toast.setAttribute('role', 'alert');
        toast.setAttribute('aria-live', 'assertive');
        toast.setAttribute('aria-atomic', 'true');

        // Build toast content
        let toastHTML = '';
        
        // Add icon if provided
        if (icon) {
            toastHTML += `
                <div class="toast-icon">
                    <i class="${icon}"></i>
                </div>
            `;
        }
        
        // Add content
        toastHTML += `
            <div class="toast-content">
                ${title ? `<div class="toast-title">${escapeHTML ? this._escapeHTML(title) : title}</div>` : ''}
                ${message ? `<div class="toast-message">${escapeHTML ? this._escapeHTML(message) : message}</div>` : ''}
            </div>
        `;
        
        // Add close button
        if (showCloseButton) {
            toastHTML += `
                <button class="toast-close" aria-label="Close">
                    <i class="fas fa-times"></i>
                </button>
            `;
        }
        
        // Add progress bar
        if (showProgress && duration > 0) {
            toastHTML += `
                <div class="toast-progress">
                    <div class="toast-progress-bar"></div>
                </div>
            `;
        }
        
        toast.innerHTML = toastHTML;
        
        // Add event listeners
        if (showCloseButton) {
            const closeBtn = toast.querySelector('.toast-close');
            if (closeBtn) {
                closeBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this._removeToast(toast);
                    if (onClose) onClose();
                    if (this.config.onClose) this.config.onClose(toast);
                });
            }
        }
        
        // Add click event to the toast if onClick is provided
        if (onClick) {
            toast.style.cursor = 'pointer';
            toast.addEventListener('click', (e) => {
                if (!e.target.closest('.toast-close')) {
                    onClick(e);
                }
            });
        }
        
        // Set up pause on hover
        if (this.config.pauseOnHover) {
            toast.addEventListener('mouseenter', () => {
                toast.dataset.paused = 'true';
                if (showProgress) {
                    const progressBar = toast.querySelector('.toast-progress:after');
                    if (progressBar) {
                        progressBar.style.animationPlayState = 'paused';
                    }
                }
            });
            
            toast.addEventListener('mouseleave', () => {
                toast.dataset.paused = 'false';
                if (showProgress) {
                    const progressBar = toast.querySelector('.toast-progress:after');
                    if (progressBar) {
                        progressBar.style.animationPlayState = 'running';
                    }
                }
            });
        }
        
        // Get the container for the specified position
        const container = this.containers.get(position);
        
        // Enforce max toasts limit
        while (this.activeToasts.length >= this.config.maxToasts) {
            const oldestToast = this.activeToasts.shift();
            this._removeToast(oldestToast, true); // Remove without animation
        }
        
        // Add toast to container
        if (this.config.newestOnTop) {
            container.prepend(toast);
        } else {
            container.appendChild(toast);
        }
        
        // Track the toast
        this.activeToasts.push(toast);
        
        // Trigger show animation after a small delay to ensure DOM is updated
        setTimeout(() => {
            toast.classList.add('show');
        }, 10);
        
        // Call onShow callback if provided
        if (options.onShow) options.onShow(toast);
        if (this.config.onShow) this.config.onShow(toast);
        
        // Set up auto-dismiss if duration is positive
        if (duration > 0) {
            toast.dataset.timeoutId = setTimeout(() => {
                // Only dismiss if not paused
                if (toast.dataset.paused !== 'true') {
                    this._removeToast(toast);
                    if (onClose) onClose();
                    if (this.config.onClose) this.config.onClose(toast);
                } else {
                    // If paused, check again after a short interval
                    const checkPaused = setInterval(() => {
                        if (toast.dataset.paused !== 'true') {
                            clearInterval(checkPaused);
                            this._removeToast(toast);
                            if (onClose) onClose();
                            if (this.config.onClose) this.config.onClose(toast);
                        }
                    }, 500);
                }
            }, duration);
        }
        
        // Set up progress bar animation
        if (showProgress && duration > 0) {
            const progressBar = toast.querySelector('.toast-progress:after');
            if (progressBar) {
                progressBar.style.animationDuration = `${duration}ms`;
            }
        }
        
        return toast;
    }

    /**
     * Remove a toast element
     * @private
     * @param {HTMLElement} toast - The toast element to remove
     * @param {boolean} [immediate=false] - Whether to remove immediately without animation
     */
    _removeToast(toast, immediate = false) {
        if (!toast) return;
        
        // Clear timeout if it exists
        if (toast.dataset.timeoutId) {
            clearTimeout(parseInt(toast.dataset.timeoutId));
        }
        
        // Remove from activeToasts array
        this.activeToasts = this.activeToasts.filter(t => t !== toast);
        
        if (immediate) {
            toast.remove();
        } else {
            // Animate out
            toast.classList.remove('show');
            
            // Remove after animation completes
            setTimeout(() => {
                if (toast && toast.parentNode) {
                    toast.remove();
                }
            }, 300); // Matching the CSS transition duration
        }
    }

    /**
     * Get the appropriate icon class for a toast type
     * @private
     * @param {string} type - Toast type
     * @returns {string} Icon class
     */
    _getIconForType(type) {
        switch (type) {
            case 'success':
                return 'fas fa-check-circle';
            case 'error':
                return 'fas fa-exclamation-circle';
            case 'warning':
                return 'fas fa-exclamation-triangle';
            case 'info':
                return 'fas fa-info-circle';
            default:
                return 'fas fa-bell';
        }
    }

    /**
     * Escape HTML to prevent XSS
     * @private
     * @param {string} html - The HTML to escape
     * @returns {string} Escaped HTML
     */
    _escapeHTML(html) {
        const div = document.createElement('div');
        div.textContent = html;
        return div.innerHTML;
    }

    /**
     * Show a success toast
     * @public
     * @param {Object} options - Toast options
     * @returns {HTMLElement} The created toast element
     */
    success(options) {
        if (typeof options === 'string') {
            options = { message: options };
        }
        return this._createToast({ ...options, type: 'success' });
    }

    /**
     * Show an error toast
     * @public
     * @param {Object} options - Toast options
     * @returns {HTMLElement} The created toast element
     */
    error(options) {
        if (typeof options === 'string') {
            options = { message: options };
        }
        return this._createToast({ ...options, type: 'error' });
    }

    /**
     * Show a warning toast
     * @public
     * @param {Object} options - Toast options
     * @returns {HTMLElement} The created toast element
     */
    warning(options) {
        if (typeof options === 'string') {
            options = { message: options };
        }
        return this._createToast({ ...options, type: 'warning' });
    }

    /**
     * Show an info toast
     * @public
     * @param {Object} options - Toast options
     * @returns {HTMLElement} The created toast element
     */
    info(options) {
        if (typeof options === 'string') {
            options = { message: options };
        }
        return this._createToast({ ...options, type: 'info' });
    }

    /**
     * Show a default toast
     * @public
     * @param {Object} options - Toast options
     * @returns {HTMLElement} The created toast element
     */
    default(options) {
        if (typeof options === 'string') {
            options = { message: options };
        }
        return this._createToast({ ...options, type: 'default' });
    }

    /**
     * Show a custom toast
     * @public
     * @param {Object} options - Toast options
     * @returns {HTMLElement} The created toast element
     */
    custom(options) {
        return this._createToast(options);
    }

    /**
     * Clear all toasts
     * @public
     * @param {boolean} [immediate=false] - Whether to clear immediately without animation
     */
    clearAll(immediate = false) {
        this.activeToasts.forEach(toast => {
            this._removeToast(toast, immediate);
        });
        this.activeToasts = [];
    }

    /**
     * Update global configuration
     * @public
     * @param {Object} options - New configuration options
     */
    updateConfig(options) {
        this.config = { ...this.config, ...options };
    }
}

// Create a global instance
const morphxToast = new MorphxToast();

// Usage examples:
/*
// Basic usage
morphxToast.success("Profile updated successfully!");
morphxToast.error("Failed to connect to server");
morphxToast.warning("Your session will expire in 5 minutes");
morphxToast.info("New message received");

// With more options
morphxToast.success({
    title: "Success!",
    message: "Your changes have been saved successfully.",
    duration: 7000,
    position: "bottom-right",
    theme: "outline",
    animation: "bounce-in",
    onClick: () => { console.log("Toast clicked"); },
    onClose: () => { console.log("Toast closed"); }
});

// Custom instance with different default settings
const customToast = new MorphxToast({
    position: "top-center",
    theme: "dark",
    animation: "fade-in",
    duration: 8000,
    maxToasts: 3,
    newestOnTop: false
});

customToast.info("This is from the custom toast instance");

// Custom toast with full configuration
morphxToast.custom({
    type: "success", // or any custom class you want to add
    title: "Custom Toast",
    message: "This is a completely custom toast notification",
    icon: "fas fa-star", // Custom icon
    position: "bottom-center",
    duration: 10000,
    theme: "icon-bg",
    animation: "slide-in-up",
    showProgress: true,
    showCloseButton: true,
    onClick: () => { alert("Custom action!"); }
});
*/