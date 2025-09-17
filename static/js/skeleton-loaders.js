/**
 * MorphX Skeleton Loaders
 * Provides functionality to show and hide skeleton loading screens
 * while content is being fetched
 */

class MorphxSkeletonLoader {
    constructor(options = {}) {
        // Default options
        this.options = {
            defaultTimeout: options.defaultTimeout || 2000,
            fadeOutDuration: options.fadeOutDuration || 300,
            contentLoadedClass: options.contentLoadedClass || 'content-loaded',
            autoInit: options.autoInit !== undefined ? options.autoInit : true,
            ...options
        };
        
        // Initialize auto loading behavior
        if (this.options.autoInit) {
            this.init();
        }
    }
    
    /**
     * Initialize the skeleton loader
     */
    init() {
        // Add event listener for page load
        document.addEventListener('DOMContentLoaded', () => {
            // Get all skeleton containers with data-auto-load attribute
            const autoLoadContainers = document.querySelectorAll('[data-skeleton-auto-load]');
            
            autoLoadContainers.forEach(container => {
                const timeout = parseInt(container.dataset.skeletonTimeout) || this.options.defaultTimeout;
                const target = container.dataset.skeletonTarget;
                
                // If a target is specified, wait for it to load
                if (target) {
                    const targetElement = document.querySelector(target);
                    if (targetElement) {
                        // If the target is an image, wait for it to load
                        if (targetElement.tagName === 'IMG') {
                            if (targetElement.complete) {
                                this.hideSkeleton(container);
                            } else {
                                targetElement.addEventListener('load', () => {
                                    this.hideSkeleton(container);
                                });
                                
                                // Also add error handling
                                targetElement.addEventListener('error', () => {
                                    this.hideSkeleton(container);
                                });
                            }
                        } else {
                            // For other elements, use a timeout
                            setTimeout(() => {
                                this.hideSkeleton(container);
                            }, timeout);
                        }
                    }
                } else {
                    // If no target is specified, use a timeout
                    setTimeout(() => {
                        this.hideSkeleton(container);
                    }, timeout);
                }
            });
        });
    }
    
    /**
     * Show a skeleton loader
     * @param {string|HTMLElement} container - The container or selector for the container
     */
    showSkeleton(container) {
        const element = typeof container === 'string' ? document.querySelector(container) : container;
        
        if (element) {
            element.classList.remove(this.options.contentLoadedClass);
        }
    }
    
    /**
     * Hide a skeleton loader
     * @param {string|HTMLElement} container - The container or selector for the container
     */
    hideSkeleton(container) {
        const element = typeof container === 'string' ? document.querySelector(container) : container;
        
        if (element) {
            element.classList.add(this.options.contentLoadedClass);
            
            // Optional fade out animation
            if (this.options.fadeOutDuration > 0) {
                const skeletons = element.querySelectorAll('.skeleton-loader');
                skeletons.forEach(skeleton => {
                    skeleton.style.transition = `opacity ${this.options.fadeOutDuration}ms ease-out`;
                    skeleton.style.opacity = '0';
                });
            }
        }
    }
    
    /**
     * Create skeleton elements programmatically
     * @param {string} type - The type of skeleton to create
     * @param {Object} options - Options for the skeleton
     * @returns {HTMLElement} The created skeleton element
     */
    createSkeleton(type, options = {}) {
        const element = document.createElement('div');
        
        // Add base skeleton class
        element.classList.add('skeleton-loader');
        
        // Add specific skeleton type class
        element.classList.add(`skeleton-${type}`);
        
        // Add any additional classes
        if (options.classes) {
            if (Array.isArray(options.classes)) {
                options.classes.forEach(cls => element.classList.add(cls));
            } else {
                element.classList.add(options.classes);
            }
        }
        
        // Set inline styles if provided
        if (options.styles) {
            Object.keys(options.styles).forEach(key => {
                element.style[key] = options.styles[key];
            });
        }
        
        return element;
    }
    
    /**
     * Create a complex skeleton structure (like a card or post)
     * @param {string} type - The type of structure to create
     * @param {Object} options - Options for the structure
     * @returns {HTMLElement} The created skeleton structure
     */
    createSkeletonStructure(type, options = {}) {
        let container;
        
        switch (type) {
            case 'post-card':
                container = document.createElement('div');
                container.className = 'skeleton-post-card';
                
                // Image
                const imageContainer = document.createElement('div');
                imageContainer.className = 'skeleton-loader skeleton-post-image';
                container.appendChild(imageContainer);
                
                // Content
                const content = document.createElement('div');
                content.className = 'skeleton-post-content';
                
                // Title
                const title = document.createElement('div');
                title.className = 'skeleton-loader skeleton-post-title';
                content.appendChild(title);
                
                // Description lines
                const lines = options.lines || 3;
                for (let i = 0; i < lines; i++) {
                    const desc = document.createElement('div');
                    desc.className = 'skeleton-loader skeleton-post-description';
                    
                    // Make the last line shorter
                    if (i === lines - 1) {
                        desc.style.width = '70%';
                    }
                    
                    content.appendChild(desc);
                }
                
                // Tags
                const meta = document.createElement('div');
                meta.className = 'skeleton-post-meta';
                
                const tags = options.tags || 3;
                for (let i = 0; i < tags; i++) {
                    const tag = document.createElement('div');
                    tag.className = 'skeleton-loader skeleton-post-tag';
                    meta.appendChild(tag);
                }
                content.appendChild(meta);
                
                // Action buttons
                const actions = document.createElement('div');
                actions.className = 'skeleton-post-actions';
                
                const buttons = options.buttons || 2;
                for (let i = 0; i < buttons; i++) {
                    const button = document.createElement('div');
                    button.className = 'skeleton-loader skeleton-post-button';
                    actions.appendChild(button);
                }
                content.appendChild(actions);
                
                container.appendChild(content);
                break;
                
            case 'profile':
                container = document.createElement('div');
                container.className = 'skeleton-profile';
                
                // Header with avatar and info
                const header = document.createElement('div');
                header.className = 'skeleton-profile-header';
                
                const avatar = document.createElement('div');
                avatar.className = 'skeleton-loader skeleton-profile-avatar';
                header.appendChild(avatar);
                
                const info = document.createElement('div');
                info.className = 'skeleton-profile-info';
                
                const name = document.createElement('div');
                name.className = 'skeleton-loader skeleton-profile-name';
                info.appendChild(name);
                
                const bio = document.createElement('div');
                bio.className = 'skeleton-loader skeleton-profile-bio';
                info.appendChild(bio);
                
                header.appendChild(info);
                container.appendChild(header);
                
                // Stats section
                const stats = document.createElement('div');
                stats.className = 'skeleton-profile-stats';
                
                const statCount = options.stats || 3;
                for (let i = 0; i < statCount; i++) {
                    const stat = document.createElement('div');
                    stat.className = 'skeleton-loader skeleton-profile-stat';
                    stats.appendChild(stat);
                }
                container.appendChild(stats);
                break;
                
            default:
                container = this.createSkeleton(type, options);
        }
        
        return container;
    }
    
    /**
     * Replace content with skeletons and show them
     * @param {string|HTMLElement} container - The container or selector for the container
     * @param {string} skeletonType - The type of skeleton to create
     * @param {number} count - The number of skeleton items to create
     * @param {Object} options - Options for the skeletons
     */
    replaceWithSkeletons(container, skeletonType, count = 1, options = {}) {
        const element = typeof container === 'string' ? document.querySelector(container) : container;
        
        if (element) {
            // Clear the container
            element.innerHTML = '';
            
            // Create and append skeletons
            for (let i = 0; i < count; i++) {
                const skeleton = this.createSkeletonStructure(skeletonType, options);
                element.appendChild(skeleton);
            }
            
            // Remove content loaded class
            element.classList.remove(this.options.contentLoadedClass);
        }
    }
}

// Create global instance
const morphxSkeleton = new MorphxSkeletonLoader();

// Usage example
/*
// Show skeleton loader programmatically
morphxSkeleton.showSkeleton('#content-container');

// Replace content with skeletons
morphxSkeleton.replaceWithSkeletons('#posts-container', 'post-card', 3, { lines: 4, tags: 2 });

// Fetch data and then hide skeletons
fetch('/api/posts')
    .then(response => response.json())
    .then(data => {
        // Process data and update the DOM
        
        // Hide skeleton loader
        morphxSkeleton.hideSkeleton('#content-container');
    });

// Create a skeleton element
const titleSkeleton = morphxSkeleton.createSkeleton('text', { 
    classes: 'skeleton-title',
    styles: { marginBottom: '2rem' }
});
document.querySelector('.page-header').appendChild(titleSkeleton);
*/