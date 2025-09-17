/**
 * MorphX - Campus Monitoring System
 * Enhanced UI/UX JavaScript
 */

console.log("MorphX Enhanced UI Initialized");

// Document Ready Function
document.addEventListener('DOMContentLoaded', function() {
    initializeUiEffects();
    setupFormValidation();
    setupDataRefresh();
    setupProfileInteractions();
    
    // Auto-hide flash messages after 5 seconds
    setTimeout(function() {
        const flashMessages = document.querySelectorAll('.flash-message');
        flashMessages.forEach(function(message) {
            message.style.opacity = '0';
            setTimeout(() => {
                message.style.display = 'none';
            }, 500);
        });
    }, 5000);
});

// Initialize UI Effects
function initializeUiEffects() {
    // Add ripple effect to all buttons
    document.querySelectorAll('.btn').forEach(button => {
        button.addEventListener('mousedown', createRippleEffect);
    });
    
    // Initialize lazy loading for images
    if ('IntersectionObserver' in window) {
        const lazyImages = document.querySelectorAll('img[data-src]');
        const imageObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    img.src = img.dataset.src;
                    img.classList.add('loaded');
                    imageObserver.unobserve(img);
                }
            });
        });
        
        lazyImages.forEach(img => imageObserver.observe(img));
    } else {
        // Fallback for browsers without IntersectionObserver
        document.querySelectorAll('img[data-src]').forEach(img => {
            img.src = img.dataset.src;
        });
    }
    
    // Initialize accordion elements
    document.querySelectorAll('.accordion-header').forEach(header => {
        header.addEventListener('click', function() {
            const content = this.nextElementSibling;
            this.classList.toggle('active');
            
            if (this.classList.contains('active')) {
                content.style.maxHeight = content.scrollHeight + 'px';
            } else {
                content.style.maxHeight = 0;
            }
        });
    });
    
    // Mobile navigation toggle
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.getElementById('navMenu');
    
    if (navToggle && navMenu) {
        navToggle.addEventListener('click', function() {
            navMenu.classList.toggle('active');
            navToggle.querySelector('i').classList.toggle('fa-bars');
            navToggle.querySelector('i').classList.toggle('fa-times');
        });
    }
    
    // Scrolled navigation effect
    window.addEventListener('scroll', function() {
        const nav = document.querySelector('.main-nav');
        if (nav) {
            if (window.scrollY > 10) {
                nav.classList.add('scrolled');
            } else {
                nav.classList.remove('scrolled');
            }
        }
    });
    
    // Initialize tooltips
    document.querySelectorAll('[data-tooltip]').forEach(tooltip => {
        const text = tooltip.getAttribute('data-tooltip');
        if (text) {
            tooltip.classList.add('tooltip');
            const tooltipText = document.createElement('span');
            tooltipText.className = 'tooltip-text';
            tooltipText.innerText = text;
            tooltip.appendChild(tooltipText);
        }
    });
}

// Setup form validation
function setupFormValidation() {
    // Find all forms
    const forms = document.querySelectorAll('form');
    
    forms.forEach(form => {
        // Add real-time validation for inputs
        const inputs = form.querySelectorAll('input, textarea, select');
        inputs.forEach(input => {
            // Skip hidden inputs
            if (input.type === 'hidden') return;
            
            // Add blur event for validation
            input.addEventListener('blur', function() {
                validateInput(input);
            });
            
            // Add input event for real-time feedback
            input.addEventListener('input', function() {
                if (input.classList.contains('error')) {
                    validateInput(input);
                }
                
                // Password strength meter
                if (input.id === 'password' && input.value) {
                    updatePasswordStrength(input);
                }
                
                // Password match validation
                if (input.id === 'password_confirm') {
                    const password = document.getElementById('password');
                    if (password && input.value) {
                        validatePasswordMatch(password, input);
                    }
                }
            });
        });
        
        // Add client-side validation on submit
        form.addEventListener('submit', function(event) {
            let valid = true;
            
            // Validate all required inputs
            const allInputs = form.querySelectorAll('input, textarea, select');
            allInputs.forEach(input => {
                // Skip hidden inputs
                if (input.type === 'hidden') return;
                
                if (!validateInput(input)) {
                    valid = false;
                }
                
                // Special validation for password confirmation
                if (input.id === 'password_confirm') {
                    const password = document.getElementById('password');
                    if (password && input.value !== password.value) {
                        valid = false;
                        addErrorToInput(input, 'Passwords do not match');
                    }
                }
            });
            
            if (!valid) {
                event.preventDefault();
                // Scroll to the first error
                const firstError = form.querySelector('.error');
                if (firstError) {
                    firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    firstError.focus();
                }
            }
        });
    });
}

// Setup data refresh for real-time data
function setupDataRefresh() {
    // Refresh campus data periodically
    const campusDataElements = document.querySelectorAll('[data-refresh]');
    
    if (campusDataElements.length > 0) {
        setInterval(() => {
            refreshCampusData();
        }, 60000); // Refresh every 60 seconds
    }
}

// Setup profile page interactions
function setupProfileInteractions() {
    // Profile edit toggle
    const editProfileBtn = document.getElementById('editProfileBtn');
    const profileForm = document.getElementById('profileForm');
    
    if (editProfileBtn && profileForm) {
        editProfileBtn.addEventListener('click', function() {
            profileForm.classList.toggle('editing');
            
            const isEditing = profileForm.classList.contains('editing');
            editProfileBtn.innerHTML = isEditing ? 
                '<i class="fas fa-times"></i> Cancel' : 
                '<i class="fas fa-edit"></i> Edit Profile';
                
            // Toggle readonly on inputs
            profileForm.querySelectorAll('input, textarea').forEach(input => {
                if (input.type !== 'submit' && input.type !== 'hidden') {
                    input.readOnly = !isEditing;
                }
            });
            
            // Show/hide submit button
            const submitBtn = profileForm.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.style.display = isEditing ? 'block' : 'none';
            }
        });
    }
}

// Ripple effect for buttons
function createRippleEffect(event) {
    const button = event.currentTarget;
    const ripple = document.createElement('span');
    const rect = button.getBoundingClientRect();
    
    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;
    
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    ripple.className = 'ripple-effect';
    
    button.appendChild(ripple);
    
    setTimeout(() => {
        ripple.remove();
    }, 600);
}

// Animate number changes
function animateNumberChange(element, oldValue, newValue) {
    const duration = 1000; // 1 second
    const start = performance.now();
    
    function updateNumber(timestamp) {
        const elapsed = timestamp - start;
        const progress = Math.min(elapsed / duration, 1);
        
        // Easing function - ease out cubic
        const easing = 1 - Math.pow(1 - progress, 3);
        
        const currentValue = Math.round(oldValue + (newValue - oldValue) * easing);
        element.textContent = currentValue;
        
        if (progress < 1) {
            requestAnimationFrame(updateNumber);
        } else {
            element.textContent = newValue;
        }
    }
    
    requestAnimationFrame(updateNumber);
}

// Get CSRF token from meta tag
function getCsrfToken() {
    return document.querySelector('meta[name="csrf-token"]').getAttribute('content');
}

// Upvote functionality with proper security and enhanced UX
function upvotePost(resourceId, btn) {
    // Add immediate visual feedback
    btn.classList.add('upvoting');
    
    // Get the CSRF token
    const csrfToken = getCsrfToken();
    
    fetch('/upvote', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken
        },
        body: JSON.stringify({resource_id: resourceId})
    })
    .then(response => {
        if (!response.ok) {
            return response.json().then(data => {
                throw new Error(data.error || 'Failed to upvote');
            });
        }
        return response.json();
    })
    .then(data => {
        if (data.upvotes !== undefined) {
            // Update the UI
            const countElement = btn.querySelector('.upvote-count');
            
            // Animate the count change
            const oldValue = parseInt(countElement.textContent);
            const newValue = data.upvotes;
            
            animateNumberChange(countElement, oldValue, newValue);
            
            // Add success animation
            btn.classList.remove('upvoting');
            btn.classList.add('upvoted');
            
            setTimeout(() => {
                btn.classList.remove('upvoted');
            }, 1500);
        }
    })
    .catch(error => {
        // Remove loading state
        btn.classList.remove('upvoting');
        
        // Show error toast
        showToast(error.message, 'error');
        console.error('Upvote error:', error);
    });
}

// Subscribe to a resource for notifications with enhanced UX
function subscribeToResource(resourceId, resourceTitle) {
    // Add immediate visual feedback
    const subscribeBtn = document.querySelector(`.post-card[data-id="${resourceId}"] .subscribe-btn`);
    if (subscribeBtn) {
        subscribeBtn.classList.add('loading');
        subscribeBtn.disabled = true;
    }
    
    const csrfToken = getCsrfToken();
    
    fetch('/subscriptions/subscribe', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken
        },
        body: JSON.stringify({
            resource_id: resourceId
        })
    })
    .then(response => {
        if (!response.ok) {
            return response.json().then(data => {
                throw new Error(data.error || 'Failed to subscribe');
            });
        }
        return response.json();
    })
    .then(data => {
        if (data.success) {
            // Replace the subscribe button with unsubscribe
            if (subscribeBtn) {
                const unsubscribeBtn = document.createElement('button');
                unsubscribeBtn.className = 'unsubscribe-btn';
                unsubscribeBtn.innerHTML = '<i class="fas fa-bell-slash"></i> Unsubscribe';
                unsubscribeBtn.onclick = function() {
                    unsubscribeFromResource(resourceId, resourceTitle);
                };
                
                // Replace the button with animation
                subscribeBtn.classList.remove('loading');
                subscribeBtn.classList.add('subscribed');
                
                setTimeout(() => {
                    subscribeBtn.parentNode.replaceChild(unsubscribeBtn, subscribeBtn);
                }, 300);
            }
            
            // Show success message
            showToast(`Subscribed to ${resourceTitle}`, 'success');
        }
    })
    .catch(error => {
        // Remove loading state
        if (subscribeBtn) {
            subscribeBtn.classList.remove('loading');
            subscribeBtn.disabled = false;
        }
        
        // Show error toast
        showToast(error.message, 'error');
        console.error('Subscribe error:', error);
    });
}

// Unsubscribe from a resource with enhanced UX
function unsubscribeFromResource(resourceId, resourceTitle) {
    // Add immediate visual feedback
    const unsubscribeBtn = document.querySelector(`.post-card[data-id="${resourceId}"] .unsubscribe-btn`);
    if (unsubscribeBtn) {
        unsubscribeBtn.classList.add('loading');
        unsubscribeBtn.disabled = true;
    }
    
    const csrfToken = getCsrfToken();
    
    fetch('/subscriptions/unsubscribe', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken
        },
        body: JSON.stringify({
            resource_id: resourceId
        })
    })
    .then(response => {
        if (!response.ok) {
            return response.json().then(data => {
                throw new Error(data.error || 'Failed to unsubscribe');
            });
        }
        return response.json();
    })
    .then(data => {
        if (data.success) {
            // Replace the unsubscribe button with subscribe
            if (unsubscribeBtn) {
                const subscribeBtn = document.createElement('button');
                subscribeBtn.className = 'subscribe-btn';
                subscribeBtn.innerHTML = '<i class="fas fa-bell"></i> Subscribe';
                subscribeBtn.onclick = function() {
                    subscribeToResource(resourceId, resourceTitle);
                };
                
                // Replace the button with animation
                unsubscribeBtn.classList.remove('loading');
                unsubscribeBtn.classList.add('unsubscribed');
                
                setTimeout(() => {
                    unsubscribeBtn.parentNode.replaceChild(subscribeBtn, unsubscribeBtn);
                }, 300);
            }
            
            // Show success message
            showToast(`Unsubscribed from ${resourceTitle}`, 'success');
        }
    })
    .catch(error => {
        // Remove loading state
        if (unsubscribeBtn) {
            unsubscribeBtn.classList.remove('loading');
            unsubscribeBtn.disabled = false;
        }
        
        // Show error toast
        showToast(error.message, 'error');
        console.error('Unsubscribe error:', error);
    });
}

// Refresh campus data via AJAX
function refreshCampusData() {
    const csrfToken = getCsrfToken();
    
    fetch('/api/campus-data', {
        method: 'GET',
        headers: {
            'X-Requested-With': 'XMLHttpRequest',
            'X-CSRFToken': csrfToken
        }
    })
    .then(response => {
        if (!response.ok) {
            return response.json().then(data => {
                throw new Error(data.error || 'Failed to fetch campus data');
            });
        }
        return response.json();
    })
    .then(data => {
        // Update elements with real-time data
        document.querySelectorAll('[data-refresh]').forEach(element => {
            const dataKey = element.getAttribute('data-refresh');
            if (data[dataKey] !== undefined) {
                // Animate value change
                const oldValue = parseInt(element.textContent);
                const newValue = data[dataKey];
                
                if (!isNaN(oldValue) && !isNaN(newValue)) {
                    animateNumberChange(element, oldValue, newValue);
                } else {
                    element.textContent = data[dataKey];
                }
                
                // Add a subtle highlight effect
                element.classList.add('highlight');
                setTimeout(() => {
                    element.classList.remove('highlight');
                }, 1000);
            }
        });
    })
    .catch(error => {
        console.error('Data refresh error:', error);
    });
}

// Helper function to show toast notifications
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const content = document.createElement('div');
    content.className = 'toast-content';
    
    const messageSpan = document.createElement('span');
    messageSpan.textContent = message;
    
    const closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.innerHTML = '<i class="fas fa-times"></i>';
    closeBtn.addEventListener('click', () => {
        removeToast(toast);
    });
    
    content.appendChild(messageSpan);
    content.appendChild(closeBtn);
    toast.appendChild(content);
    
    document.body.appendChild(toast);
    
    // Animate in
    setTimeout(() => {
        toast.classList.add('show');
    }, 10);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        removeToast(toast);
    }, 5000);
}

// Helper to remove toast
function removeToast(toast) {
    toast.classList.remove('show');
    setTimeout(() => {
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    }, 300);
}

// Helper function to validate an input
function validateInput(input) {
    // Skip hidden inputs
    if (input.type === 'hidden') return true;
    
    let isValid = true;
    let errorMessage = '';
    
    // Clear previous errors
    removeErrorFromInput(input);
    
    // Required validation
    if (input.hasAttribute('required') && !input.value.trim()) {
        isValid = false;
        errorMessage = 'This field is required';
    }
    // Email validation
    else if (input.type === 'email' && input.value.trim()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(input.value.trim())) {
            isValid = false;
            errorMessage = 'Please enter a valid email address';
        }
    }
    // Pattern validation
    else if (input.hasAttribute('pattern') && input.value.trim()) {
        const pattern = new RegExp(input.getAttribute('pattern'));
        if (!pattern.test(input.value)) {
            isValid = false;
            errorMessage = input.getAttribute('title') || 'Please match the requested format';
        }
    }
    // Min length validation
    else if (input.hasAttribute('minlength') && input.value.trim()) {
        const minLength = parseInt(input.getAttribute('minlength'));
        if (input.value.length < minLength) {
            isValid = false;
            errorMessage = `Please use at least ${minLength} characters`;
        }
    }
    // Max length validation
    else if (input.hasAttribute('maxlength') && input.value.trim()) {
        const maxLength = parseInt(input.getAttribute('maxlength'));
        if (input.value.length > maxLength) {
            isValid = false;
            errorMessage = `Please use no more than ${maxLength} characters`;
        }
    }
    
    // Add error styling and message if invalid
    if (!isValid) {
        addErrorToInput(input, errorMessage);
    }
    
    return isValid;
}

// Function to add error styling and message to an input
function addErrorToInput(input, message) {
    input.classList.add('error');
    
    // Add error message if not exists
    if (!input.nextElementSibling || !input.nextElementSibling.classList.contains('field-error')) {
        const errorMsg = document.createElement('div');
        errorMsg.className = 'field-error';
        errorMsg.textContent = message;
        input.parentNode.insertBefore(errorMsg, input.nextSibling);
    } else {
        // Update existing error message
        input.nextElementSibling.textContent = message;
    }
    
    // Add aria attributes for accessibility
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', input.id + '-error');
}

// Function to remove error styling and message from an input
function removeErrorFromInput(input) {
    input.classList.remove('error');
    
    // Remove error message if exists
    if (input.nextElementSibling && input.nextElementSibling.classList.contains('field-error')) {
        input.nextElementSibling.remove();
    }
    
    // Remove aria attributes
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
}

// Function to validate password match
function validatePasswordMatch(password, confirmPassword) {
    if (password.value !== confirmPassword.value) {
        addErrorToInput(confirmPassword, 'Passwords do not match');
        return false;
    } else {
        removeErrorFromInput(confirmPassword);
        return true;
    }
}

// Function to update password strength meter
function updatePasswordStrength(passwordInput) {
    const password = passwordInput.value;
    const meter = document.querySelector('.password-strength .meter');
    if (!meter) return;
    
    // Calculate password strength
    let strength = 0;
    
    // Length check
    if (password.length >= 8) strength += 1;
    if (password.length >= 12) strength += 1;
    
    // Character type checks
    if (/[a-z]/.test(password)) strength += 1; // lowercase
    if (/[A-Z]/.test(password)) strength += 1; // uppercase
    if (/[0-9]/.test(password)) strength += 1; // numbers
    if (/[^a-zA-Z0-9]/.test(password)) strength += 1; // special chars
    
    // Update meter
    meter.className = 'meter';
    
    if (password.length === 0) {
        meter.style.width = '0%';
    } else {
        const percentage = Math.min(100, (strength / 6) * 100);
        meter.style.width = percentage + '%';
        
        if (percentage < 30) {
            meter.classList.add('weak');
        } else if (percentage < 70) {
            meter.classList.add('medium');
        } else {
            meter.classList.add('strong');
        }
    }
}
console.log("MorphX Enhanced UI Initialized");

// Document Ready Function
document.addEventListener('DOMContentLoaded', function() {
    initializeUiEffects();
    setupFormValidation();
    setupDataRefresh();
    setupProfileInteractions();
});

// Initialize UI Effects
function initializeUiEffects() {
    // Add ripple effect to all buttons
    document.querySelectorAll('.btn').forEach(button => {
        button.addEventListener('mousedown', createRippleEffect);
    });
    
    // Initialize lazy loading for images
    if ('IntersectionObserver' in window) {
        const lazyImages = document.querySelectorAll('img[data-src]');
        const imageObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    img.src = img.dataset.src;
                    img.classList.add('loaded');
                    imageObserver.unobserve(img);
                }
            });
        });
        
        lazyImages.forEach(img => imageObserver.observe(img));
    } else {
        // Fallback for browsers without IntersectionObserver
        document.querySelectorAll('img[data-src]').forEach(img => {
            img.src = img.dataset.src;
        });
    }
    
    // Initialize accordion elements
    document.querySelectorAll('.accordion-header').forEach(header => {
        header.addEventListener('click', function() {
            const content = this.nextElementSibling;
            this.classList.toggle('active');
            
            if (this.classList.contains('active')) {
                content.style.maxHeight = content.scrollHeight + 'px';
            } else {
                content.style.maxHeight = 0;
            }
        });
    });
}

// Ripple effect for buttons
function createRippleEffect(event) {
    const button = event.currentTarget;
    const ripple = document.createElement('span');
    const rect = button.getBoundingClientRect();
    
    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;
    
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    ripple.className = 'ripple-effect';
    
    button.appendChild(ripple);
    
    setTimeout(() => {
        ripple.remove();
    }, 600);
}

// Get CSRF token from meta tag
function getCsrfToken() {
    return document.querySelector('meta[name="csrf-token"]').getAttribute('content');
}

// Upvote functionality with proper security and enhanced UX
function upvotePost(resourceId, btn) {
    // Add immediate visual feedback
    btn.classList.add('upvoting');
    
    // Get the CSRF token
    const csrfToken = getCsrfToken();
    
    fetch('/upvote', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken
        },
        body: JSON.stringify({resource_id: resourceId})
    })
    .then(response => {
        if (!response.ok) {
            return response.json().then(data => {
                throw new Error(data.error || 'Failed to upvote');
            });
        }
        return response.json();
    })
    .then(data => {
        if (data.upvotes !== undefined) {
            // Update the UI
            const countElement = btn.querySelector('.upvote-count');
            
            // Animate the count change
            const oldValue = parseInt(countElement.textContent);
            const newValue = data.upvotes;
            
            animateNumberChange(countElement, oldValue, newValue);
            
            // Add success animation
            btn.classList.remove('upvoting');
            btn.classList.add('upvoted');
            
            setTimeout(() => {
                btn.classList.remove('upvoted');
            }, 1500);
        }
    })
    .catch(error => {
        // Remove loading state
        btn.classList.remove('upvoting');
        
        // Show error toast
        showToast(error.message, 'error');
        console.error('Upvote error:', error);
    });
}

// Subscribe to a resource for notifications with enhanced UX
function subscribeToResource(resourceId, resourceTitle) {
    // Add immediate visual feedback
    const subscribeBtn = document.querySelector(`.post-card[data-id="${resourceId}"] .subscribe-btn`);
    if (subscribeBtn) {
        subscribeBtn.classList.add('loading');
        subscribeBtn.disabled = true;
    }
    
    const csrfToken = getCsrfToken();
    
    fetch('/subscriptions/subscribe', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken
        },
        body: JSON.stringify({
            resource_id: resourceId
        })
    })
    .then(response => {
        if (!response.ok) {
            return response.json().then(data => {
                throw new Error(data.error || 'Failed to subscribe');
            });
        }
        return response.json();
    })
    .then(data => {
        if (data.success) {
            // Replace the subscribe button with unsubscribe
            if (subscribeBtn) {
                const unsubscribeBtn = document.createElement('button');
                unsubscribeBtn.className = 'unsubscribe-btn';
                unsubscribeBtn.innerHTML = '<i class="fas fa-bell-slash"></i> Unsubscribe';
                unsubscribeBtn.onclick = function() {
                    unsubscribeFromResource(resourceId, resourceTitle);
                };
                
                // Replace the button with animation
                subscribeBtn.classList.remove('loading');
                subscribeBtn.classList.add('subscribed');
                
                setTimeout(() => {
                    subscribeBtn.parentNode.replaceChild(unsubscribeBtn, subscribeBtn);
                }, 300);
            }
            
            // Show success message
            showToast(`Subscribed to ${resourceTitle}`, 'success');
        }
    })
    .catch(error => {
        // Remove loading state
        if (subscribeBtn) {
            subscribeBtn.classList.remove('loading');
            subscribeBtn.disabled = false;
        }
        
        // Show error toast
        showToast(error.message, 'error');
        console.error('Subscribe error:', error);
    });
}

// Unsubscribe from a resource
function unsubscribeFromResource(resourceId, resourceTitle) {
    const csrfToken = getCsrfToken();
    
    fetch('/subscriptions/unsubscribe', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken
        },
        body: JSON.stringify({
            resource_id: resourceId
        })
    })
    .then(response => {
        if (!response.ok) {
            return response.json().then(data => {
                throw new Error(data.error || 'Failed to unsubscribe');
            });
        }
        return response.json();
    })
    .then(data => {
        if (data.success) {
            // Replace the unsubscribe button with subscribe
            const unsubscribeBtn = document.querySelector(`.post-card[data-id="${resourceId}"] .unsubscribe-btn`);
            if (unsubscribeBtn) {
                const subscribeBtn = document.createElement('button');
                subscribeBtn.className = 'subscribe-btn';
                subscribeBtn.innerHTML = '<i class="fa fa-bell"></i> Subscribe';
                subscribeBtn.onclick = function() {
                    subscribeToResource(resourceId, resourceTitle);
                };
                
                // Replace the button
                unsubscribeBtn.parentNode.replaceChild(subscribeBtn, unsubscribeBtn);
            }
            
            // Show success message
            showToast(`Unsubscribed from ${resourceTitle}`, 'success');
        }
    })
    .catch(error => {
        showToast(error.message, 'error');
        console.error('Unsubscribe error:', error);
    });
}

// Helper function to show toast notifications
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <div class="toast-content">
            <span>${message}</span>
            <button class="toast-close">&times;</button>
        </div>
    `;
    
    document.body.appendChild(toast);
    
    // Fade in
    setTimeout(() => {
        toast.classList.add('show');
    }, 10);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        removeToast(toast);
    }, 5000);
    
    // Add close button handler
    const closeBtn = toast.querySelector('.toast-close');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            removeToast(toast);
        });
    }
}

// Helper to remove toast
function removeToast(toast) {
    toast.classList.remove('show');
    setTimeout(() => {
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    }, 300);
}

// Add input validation for forms
document.addEventListener('DOMContentLoaded', function() {
    // Find all forms
    const forms = document.querySelectorAll('form');
    
    forms.forEach(form => {
        // Add real-time validation for inputs
        const inputs = form.querySelectorAll('input, textarea, select');
        inputs.forEach(input => {
            // Skip hidden inputs
            if (input.type === 'hidden') return;
            
            // Add blur event for validation
            input.addEventListener('blur', function() {
                validateInput(input);
            });
            
            // Add input event for real-time feedback
            input.addEventListener('input', function() {
                if (input.classList.contains('error')) {
                    validateInput(input);
                }
                
                // Password strength meter
                if (input.id === 'password' && input.value) {
                    updatePasswordStrength(input);
                }
                
                // Password match validation
                if (input.id === 'password_confirm') {
                    const password = document.getElementById('password');
                    if (password && input.value) {
                        validatePasswordMatch(password, input);
                    }
                }
            });
        });
        
        // Add client-side validation on submit
        form.addEventListener('submit', function(event) {
            let valid = true;
            
            // Validate all required inputs
            const allInputs = form.querySelectorAll('input, textarea, select');
            allInputs.forEach(input => {
                // Skip hidden inputs
                if (input.type === 'hidden') return;
                
                if (!validateInput(input)) {
                    valid = false;
                }
                
                // Special validation for password confirmation
                if (input.id === 'password_confirm') {
                    const password = document.getElementById('password');
                    if (password && input.value !== password.value) {
                        valid = false;
                        addErrorToInput(input, 'Passwords do not match');
                    }
                }
            });
            
            if (!valid) {
                event.preventDefault();
                // Scroll to the first error
                const firstError = form.querySelector('.error');
                if (firstError) {
                    firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    firstError.focus();
                }
            }
        });
    });
    
    // Auto-hide flash messages after 5 seconds
    setTimeout(function() {
        const flashMessages = document.querySelectorAll('.flash-message');
        flashMessages.forEach(function(message) {
            message.style.display = 'none';
        });
    }, 5000);
});

// Helper function to validate an input
function validateInput(input) {
    // Skip hidden inputs
    if (input.type === 'hidden') return true;
    
    let isValid = true;
    let errorMessage = '';
    
    // Clear previous errors
    removeErrorFromInput(input);
    
    // Required validation
    if (input.hasAttribute('required') && !input.value.trim()) {
        isValid = false;
        errorMessage = 'This field is required';
    }
    // Email validation
    else if (input.type === 'email' && input.value.trim()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(input.value.trim())) {
            isValid = false;
            errorMessage = 'Please enter a valid email address';
        }
    }
    // Pattern validation
    else if (input.hasAttribute('pattern') && input.value.trim()) {
        const pattern = new RegExp(input.getAttribute('pattern'));
        if (!pattern.test(input.value)) {
            isValid = false;
            errorMessage = input.getAttribute('title') || 'Please match the requested format';
        }
    }
    // Min length validation
    else if (input.hasAttribute('minlength') && input.value.trim()) {
        const minLength = parseInt(input.getAttribute('minlength'));
        if (input.value.length < minLength) {
            isValid = false;
            errorMessage = `Please use at least ${minLength} characters`;
        }
    }
    // Max length validation
    else if (input.hasAttribute('maxlength') && input.value.trim()) {
        const maxLength = parseInt(input.getAttribute('maxlength'));
        if (input.value.length > maxLength) {
            isValid = false;
            errorMessage = `Please use no more than ${maxLength} characters`;
        }
    }
    
    // Add error styling and message if invalid
    if (!isValid) {
        addErrorToInput(input, errorMessage);
    }
    
    return isValid;
}

// Function to add error styling and message to an input
function addErrorToInput(input, message) {
    input.classList.add('error');
    
    // Add error message if not exists
    if (!input.nextElementSibling || !input.nextElementSibling.classList.contains('field-error')) {
        const errorMsg = document.createElement('div');
        errorMsg.className = 'field-error';
        errorMsg.textContent = message;
        input.parentNode.insertBefore(errorMsg, input.nextSibling);
    } else {
        // Update existing error message
        input.nextElementSibling.textContent = message;
    }
    
    // Add aria attributes for accessibility
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', input.id + '-error');
}

// Function to remove error styling and message from an input
function removeErrorFromInput(input) {
    input.classList.remove('error');
    
    // Remove error message if exists
    if (input.nextElementSibling && input.nextElementSibling.classList.contains('field-error')) {
        input.nextElementSibling.remove();
    }
    
    // Remove aria attributes
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
}

// Function to validate password match
function validatePasswordMatch(password, confirmPassword) {
    if (password.value !== confirmPassword.value) {
        addErrorToInput(confirmPassword, 'Passwords do not match');
        return false;
    } else {
        removeErrorFromInput(confirmPassword);
        return true;
    }
}

// Function to update password strength meter
function updatePasswordStrength(passwordInput) {
    const password = passwordInput.value;
    const meter = document.querySelector('.password-strength .meter');
    if (!meter) return;
    
    // Calculate password strength
    let strength = 0;
    
    // Length check
    if (password.length >= 8) strength += 1;
    if (password.length >= 12) strength += 1;
    
    // Character type checks
    if (/[a-z]/.test(password)) strength += 1; // lowercase
    if (/[A-Z]/.test(password)) strength += 1; // uppercase
    if (/[0-9]/.test(password)) strength += 1; // numbers
    if (/[^a-zA-Z0-9]/.test(password)) strength += 1; // special chars
    
    // Update meter
    meter.className = 'meter';
    
    if (password.length === 0) {
        meter.style.width = '0%';
    } else {
        const percentage = Math.min(100, (strength / 6) * 100);
        meter.style.width = percentage + '%';
        
        if (percentage < 30) {
            meter.classList.add('weak');
        } else if (percentage < 70) {
            meter.classList.add('medium');
        } else {
            meter.classList.add('strong');
        }
    }
}
});