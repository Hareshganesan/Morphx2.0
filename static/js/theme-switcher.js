/**
 * MorphX Theme Switcher
 * Provides functionality to toggle between light and dark modes
 * with smooth transitions and persistent preferences
 */

class MorphxThemeSwitcher {
    constructor(options = {}) {
        // Default options
        this.options = {
            storageKey: options.storageKey || 'morphx-theme',
            defaultTheme: options.defaultTheme || 'light',
            transitionClass: options.transitionClass || 'theme-transition',
            systemPreference: options.systemPreference !== undefined ? options.systemPreference : true,
            ...options
        };
        
        // Initialize theme
        this.init();
    }
    
    /**
     * Initialize the theme switcher
     */
    init() {
        // Get the current theme
        this.currentTheme = this.getThemePreference();
        
        // Apply the theme
        this.applyTheme(this.currentTheme);
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Setup system preference detection if enabled
        if (this.options.systemPreference) {
            this.setupSystemPreferenceDetection();
        }
    }
    
    /**
     * Get the user's theme preference
     * @returns {string} The preferred theme ('light' or 'dark')
     */
    getThemePreference() {
        // Check localStorage first
        const storedTheme = localStorage.getItem(this.options.storageKey);
        if (storedTheme) {
            return storedTheme;
        }
        
        // Check system preference if enabled
        if (this.options.systemPreference && window.matchMedia) {
            if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
                return 'dark';
            }
        }
        
        // Fall back to default theme
        return this.options.defaultTheme;
    }
    
    /**
     * Apply the specified theme
     * @param {string} theme - The theme to apply ('light' or 'dark')
     */
    applyTheme(theme) {
        // Update data attribute on document element
        document.documentElement.setAttribute('data-theme', theme);
        
        // Update any toggle switches
        const toggles = document.querySelectorAll('.theme-switch input');
        toggles.forEach(toggle => {
            toggle.checked = theme === 'dark';
        });
        
        // Add transition class to body
        document.body.classList.add(this.options.transitionClass);
        
        // Update nav elements visibility immediately - RED COLOR VERSION
        if (theme === 'dark') {
            // Ensure navbar elements are visible in dark mode with RED color
            document.querySelectorAll('.nav-link').forEach(link => {
                link.style.color = '#ff3333';
            });
            
            // Fix logo visibility with RED color
            const logoLinks = document.querySelectorAll('.nav-logo a');
            logoLinks.forEach(link => {
                link.style.color = '#ff3333';
            });
            
            // Add global red color to all text elements
            document.querySelectorAll('p, h1, h2, h3, h4, h5, h6, span, div, a, li, label, button').forEach(element => {
                element.style.color = '#ff3333';
            });
        } else {
            // Reset inline styles when switching back to light mode
            document.querySelectorAll('.nav-link').forEach(link => {
                link.style.color = '';
            });
            
            document.querySelectorAll('.nav-logo a').forEach(link => {
                link.style.color = '';
            });
        }
        
        // Remove transition class after animation completes
        setTimeout(() => {
            document.body.classList.remove(this.options.transitionClass);
        }, 500);
        
        // Store the preference
        localStorage.setItem(this.options.storageKey, theme);
        
        // Update the current theme
        this.currentTheme = theme;
        
        // Dispatch theme change event
        this.dispatchThemeChangeEvent(theme);
    }
    
    /**
     * Toggle between light and dark themes
     */
    toggleTheme() {
        const newTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        this.applyTheme(newTheme);
    }
    
    /**
     * Setup event listeners for theme toggling
     */
    setupEventListeners() {
        // Listen for toggle changes after DOM is loaded
        document.addEventListener('DOMContentLoaded', () => {
            const toggles = document.querySelectorAll('.theme-switch input');
            toggles.forEach(toggle => {
                toggle.addEventListener('change', () => {
                    this.toggleTheme();
                });
            });
            
            // Listen for click on mobile theme icon
            const mobileThemeIcon = document.querySelector('.theme-icon-mobile');
            if (mobileThemeIcon) {
                mobileThemeIcon.addEventListener('click', () => {
                    this.toggleTheme();
                });
            }
        });
    }
    
    /**
     * Setup detection for system color scheme preference changes
     */
    setupSystemPreferenceDetection() {
        if (window.matchMedia) {
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
                // Only change theme if user hasn't explicitly set a preference
                if (!localStorage.getItem(this.options.storageKey)) {
                    const newTheme = e.matches ? 'dark' : 'light';
                    this.applyTheme(newTheme);
                }
            });
        }
    }
    
    /**
     * Dispatch a custom event when the theme changes
     * @param {string} theme - The new theme
     */
    dispatchThemeChangeEvent(theme) {
        const event = new CustomEvent('themeChange', {
            detail: { theme: theme }
        });
        document.dispatchEvent(event);
    }
    
    /**
     * Set the theme directly
     * @param {string} theme - The theme to set ('light' or 'dark')
     */
    setTheme(theme) {
        if (theme === 'light' || theme === 'dark') {
            this.applyTheme(theme);
        } else {
            console.warn('Invalid theme specified. Use "light" or "dark".');
        }
    }
    
    /**
     * Reset to system preference
     */
    resetToSystemPreference() {
        localStorage.removeItem(this.options.storageKey);
        
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            this.applyTheme('dark');
        } else {
            this.applyTheme('light');
        }
    }
}

// Create global instance
const morphxTheme = new MorphxThemeSwitcher();

// Initialize when document is ready
document.addEventListener('DOMContentLoaded', function() {
    // Additional initialization if needed
    
    // Listen for theme changes to update UI elements
    document.addEventListener('themeChange', function(e) {
        const theme = e.detail.theme;
        
        // Update theme icon in mobile menu if it exists
        const mobileThemeIcon = document.querySelector('.theme-icon-mobile i');
        if (mobileThemeIcon) {
            if (theme === 'dark') {
                mobileThemeIcon.classList.remove('fa-sun');
                mobileThemeIcon.classList.add('fa-moon');
            } else {
                mobileThemeIcon.classList.remove('fa-moon');
                mobileThemeIcon.classList.add('fa-sun');
            }
        }
        
        // You can add more UI updates here
    });
});