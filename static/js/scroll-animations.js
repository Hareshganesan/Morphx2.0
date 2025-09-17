/**
 * MorphX Advanced Scroll Animations
 * Provides smooth, engaging animations triggered by scrolling
 */

class MorphxScrollAnimations {
    constructor(options = {}) {
        // Default options
        this.options = {
            threshold: options.threshold || 0.1,
            rootMargin: options.rootMargin || '0px',
            once: options.once !== undefined ? options.once : true,
            animateCSS: options.animateCSS !== undefined ? options.animateCSS : true,
            animateParallax: options.animateParallax !== undefined ? options.animateParallax : true,
            animateCounters: options.animateCounters !== undefined ? options.animateCounters : true,
            defaultAnimation: options.defaultAnimation || 'fade-in',
            disableOnMobile: options.disableOnMobile !== undefined ? options.disableOnMobile : false,
            ...options
        };

        // Store elements with animations
        this.elements = [];
        this.parallaxElements = [];
        this.counterElements = [];
        this.observer = null;
        
        // Check if IntersectionObserver is supported
        if ('IntersectionObserver' in window) {
            this.initIntersectionObserver();
        } else {
            this.fallbackAnimation();
        }
        
        // Initialize
        this.init();
    }

    /**
     * Initialize the animation system
     */
    init() {
        // Check if we should disable on mobile
        if (this.options.disableOnMobile && this.isMobile()) {
            this.showAllElements();
            return;
        }
        
        // Collect all elements to animate
        this.collectAnimatableElements();
        
        // Setup scroll handlers for parallax if enabled
        if (this.options.animateParallax) {
            this.setupParallaxElements();
            window.addEventListener('scroll', this.handleParallaxScroll.bind(this), { passive: true });
        }
        
        // Setup number counters if enabled
        if (this.options.animateCounters) {
            this.setupCounterElements();
        }
        
        // Initial check for elements in view
        this.checkElementsInView();
    }
    
    /**
     * Initialize the Intersection Observer
     */
    initIntersectionObserver() {
        this.observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    this.animateElement(entry.target);
                    
                    // If animation should only happen once, unobserve
                    if (this.options.once) {
                        this.observer.unobserve(entry.target);
                    }
                } else if (!this.options.once) {
                    // If not using "once" option, remove class when out of view
                    entry.target.classList.remove('in-view');
                }
            });
        }, {
            threshold: this.options.threshold,
            rootMargin: this.options.rootMargin
        });
    }
    
    /**
     * Collect all elements to be animated
     */
    collectAnimatableElements() {
        // Get all elements with data-scroll attribute
        const scrollElements = document.querySelectorAll('[data-scroll]');
        scrollElements.forEach(element => {
            this.elements.push(element);
            this.observer.observe(element);
        });
        
        // Get stagger grid elements
        const staggerGrids = document.querySelectorAll('.stagger-grid');
        staggerGrids.forEach(grid => {
            this.elements.push(grid);
            this.observer.observe(grid);
        });
        
        // Get progress bar elements
        const progressBars = document.querySelectorAll('.progress-bar-animated');
        progressBars.forEach(bar => {
            this.elements.push(bar);
            this.observer.observe(bar);
        });
        
        // Get reveal text elements
        const revealTexts = document.querySelectorAll('.reveal-text');
        revealTexts.forEach(text => {
            this.elements.push(text);
            this.observer.observe(text);
        });
        
        // Get masked image reveals
        const imageReveals = document.querySelectorAll('.image-mask-reveal');
        imageReveals.forEach(image => {
            this.elements.push(image);
            this.observer.observe(image);
        });
    }
    
    /**
     * Set up parallax elements
     */
    setupParallaxElements() {
        const parallaxElements = document.querySelectorAll('.parallax-bg');
        this.parallaxElements = Array.from(parallaxElements);
        
        // Initial parallax positioning
        this.handleParallaxScroll();
    }
    
    /**
     * Set up counter elements
     */
    setupCounterElements() {
        const counterElements = document.querySelectorAll('.number-counter');
        
        counterElements.forEach(counter => {
            this.counterElements.push(counter);
            this.observer.observe(counter);
            
            // Store the target number
            const targetNumber = parseInt(counter.textContent, 10);
            counter.dataset.target = targetNumber;
            counter.textContent = '0';
        });
    }
    
    /**
     * Handle parallax scrolling effect
     */
    handleParallaxScroll() {
        if (!this.parallaxElements.length) return;
        
        const scrollTop = window.pageYOffset;
        
        this.parallaxElements.forEach(element => {
            const speed = element.dataset.speed || 0.5;
            const yPos = -(scrollTop * speed);
            element.style.transform = `translate3d(0, ${yPos}px, 0)`;
        });
    }
    
    /**
     * Animate a specific element
     * @param {HTMLElement} element - The element to animate
     */
    animateElement(element) {
        // Add in-view class to trigger CSS animations
        element.classList.add('in-view');
        
        // If it's a counter element, animate the number
        if (element.classList.contains('number-counter')) {
            this.animateCounter(element);
        }
    }
    
    /**
     * Animate a number counter
     * @param {HTMLElement} counterElement - The counter element
     */
    animateCounter(counterElement) {
        const target = parseInt(counterElement.dataset.target, 10);
        const duration = parseInt(counterElement.dataset.duration, 10) || 2000;
        const startTime = performance.now();
        const startValue = 0;
        
        const easeOutQuad = t => t * (2 - t);
        
        const updateCounter = (currentTime) => {
            const elapsedTime = currentTime - startTime;
            const progress = Math.min(elapsedTime / duration, 1);
            const easedProgress = easeOutQuad(progress);
            const currentValue = Math.floor(startValue + (target - startValue) * easedProgress);
            
            counterElement.textContent = currentValue;
            
            if (progress < 1) {
                requestAnimationFrame(updateCounter);
            } else {
                counterElement.textContent = target;
            }
        };
        
        requestAnimationFrame(updateCounter);
    }
    
    /**
     * Check which elements are in view on initialization
     */
    checkElementsInView() {
        this.elements.forEach(element => {
            if (this.isElementInView(element)) {
                this.animateElement(element);
                if (this.options.once) {
                    this.observer.unobserve(element);
                }
            }
        });
    }
    
    /**
     * Check if an element is in the viewport
     * @param {HTMLElement} element - The element to check
     * @returns {boolean} Whether the element is in view
     */
    isElementInView(element) {
        const rect = element.getBoundingClientRect();
        const windowHeight = window.innerHeight || document.documentElement.clientHeight;
        
        // Element is considered in view if a portion of it is visible
        return (
            rect.top <= windowHeight * (1 - this.options.threshold) &&
            rect.bottom >= windowHeight * this.options.threshold
        );
    }
    
    /**
     * Fallback for browsers without IntersectionObserver
     */
    fallbackAnimation() {
        // Simply show all elements without animations
        this.showAllElements();
        
        console.warn('IntersectionObserver not supported. Animations are disabled.');
    }
    
    /**
     * Show all elements without animation
     */
    showAllElements() {
        document.querySelectorAll('[data-scroll], .stagger-grid, .progress-bar-animated, .reveal-text, .image-mask-reveal')
            .forEach(element => {
                element.classList.add('in-view');
                
                // If counter, set to target value
                if (element.classList.contains('number-counter')) {
                    const target = parseInt(element.dataset.target, 10);
                    element.textContent = target;
                }
            });
    }
    
    /**
     * Check if the user is on a mobile device
     * @returns {boolean} Whether the user is on a mobile device
     */
    isMobile() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    }
    
    /**
     * Refresh animations by recollecting elements
     * Useful when elements are added to the DOM dynamically
     */
    refresh() {
        // Clear existing elements
        this.elements = [];
        
        // Recollect elements
        this.collectAnimatableElements();
        
        // Check for elements in view
        this.checkElementsInView();
    }
}

// Create global instance with default settings
const morphxScrollAnimations = new MorphxScrollAnimations();

// Initialize when document is ready
document.addEventListener('DOMContentLoaded', function() {
    // Re-check for new elements after a short delay
    // Useful for elements added by other scripts
    setTimeout(() => {
        morphxScrollAnimations.refresh();
    }, 500);
});

// Export the class for potential use as a module
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MorphxScrollAnimations;
}