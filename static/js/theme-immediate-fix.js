/**
 * Immediate Theme Fix Script
 * This script runs immediately to prevent flash of unstyled content
 * with wrong colors in dark mode
 */

(function() {
    // Get theme from localStorage
    const storedTheme = localStorage.getItem('morphx-theme');
    
    // Apply theme immediately
    if (storedTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        
        // Create a style element for immediate fixes - RED COLOR VERSION
        const style = document.createElement('style');
        style.textContent = `
            .nav-link { color: #ff3333 !important; }
            .nav-logo a { color: #ff3333 !important; }
            body { background-color: #212529; color: #ff3333 !important; }
            h1, h2, h3, h4, h5, h6, p, span, div, a, li, button, input, select, textarea { color: #ff3333 !important; }
        `;
        document.head.appendChild(style);
    }
})();