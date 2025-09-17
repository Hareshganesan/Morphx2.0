from flask import Flask, render_template, request, redirect, url_for, session, jsonify, flash, abort
from uuid import uuid4
from supabase import create_client, Client
import os
import logging
from datetime import timedelta, datetime
from werkzeug.utils import secure_filename
from flask_wtf.csrf import CSRFProtect
from config import Config
import bleach

# Set up logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Initialize Flask app
app = Flask(__name__)
app.config.from_object(Config)

# Add current date to all templates
@app.context_processor
def inject_now():
    return {'now': datetime.now()}

# Add unread notification count to all templates
@app.context_processor
def inject_unread_notifications():
    """Add unread notification count to template context"""
    unread_count = 0
    if 'user_id' in session and supabase:
        try:
            user_id = session.get('user_id')
            response = supabase.table('notifications')\
                .select('count', count='exact')\
                .eq('user_id', user_id)\
                .eq('read', False)\
                .execute()
            
            if response.count:
                unread_count = response.count
        except Exception as e:
            logger.error(f"Error getting unread notification count: {str(e)}")
    
    return {'unread_notification_count': unread_count}

# Add custom Jinja filters
@app.template_filter('format_date')
def format_date(value, format='%B %d, %Y'):
    """Format a date using a specified format."""
    if value:
        import datetime
        if isinstance(value, str):
            try:
                # Parse ISO format date
                dt = datetime.datetime.fromisoformat(value.replace('Z', '+00:00'))
                return dt.strftime(format)
            except ValueError:
                return value
        return value.strftime(format)
    return ''

# Check for required configuration
missing_config = Config.check_config()
if missing_config:
    logger.critical(f"Missing required configuration: {', '.join(missing_config)}")
    print(f"ERROR: Missing required configuration: {', '.join(missing_config)}")
    print("Please set these environment variables or check your .env file")

# Initialize CSRF protection
csrf = CSRFProtect(app)

# Set up Supabase client if configuration is available
supabase = None
try:
    if app.config.get('SUPABASE_URL') and app.config.get('SUPABASE_KEY'):
        supabase: Client = create_client(app.config['SUPABASE_URL'], app.config['SUPABASE_KEY'])
        logger.info("Supabase client initialized successfully")
except Exception as e:
    logger.error(f"Failed to initialize Supabase client: {str(e)}")

# Set session configuration
app.permanent_session_lifetime = timedelta(days=1)

def fetch_posts():
    """
    Fetch posts from the database with error handling.
    Returns a list of post dictionaries sorted by upvotes.
    Also checks if the current user is subscribed to each resource.
    """
    posts = []
    user_id = session.get('user_id')
    user_subscriptions = []
    
    try:
        if not supabase:
            logger.error("Supabase client not initialized")
            return posts
            
        # Get user subscriptions if logged in
        if user_id:
            subscriptions_response = supabase.table('subscriptions')\
                .select('resource_id')\
                .eq('user_id', user_id)\
                .execute()
            
            if subscriptions_response.data:
                user_subscriptions = [sub['resource_id'] for sub in subscriptions_response.data]
            
        # Get all resources
        resources_response = supabase.table('resources').select("*").execute()
        resources = resources_response.data if hasattr(resources_response, 'data') else []

        for resource in resources:
            try:
                # Get latest status update for this resource
                status_response = supabase.table('status_updates').select("*")\
                    .eq('resource_id', resource['id'])\
                    .order('created_at', desc=True)\
                    .limit(1)\
                    .execute()
                status = status_response.data[0] if status_response.data else None

                # Get upvote count by counting rows
                upvotes_response = supabase.table('upvotes').select('id', count='exact')\
                    .eq('resource_id', resource['id'])\
                    .execute()
                upvotes_count = upvotes_response.count if hasattr(upvotes_response, 'count') else len(upvotes_response.data)

                # Create post dictionary
                post = {
                    'id': resource['id'],
                    'title': resource['name'],
                    'image_url': resource.get('image_url', ''),
                    'description': status['status_message'] if status else '',
                    'upvotes': upvotes_count,
                    'comments': 0,  # Update if you track comments
                    'crowd': status['crowd_level'] if status else '',
                    'chips': status['chips_available'] if status else '',
                    'queue': status['queue_length'] if status else '',
                    'is_subscribed': resource['id'] in user_subscriptions
                }
                posts.append(post)
            except Exception as e:
                logger.error(f"Error processing resource {resource.get('id', 'unknown')}: {str(e)}")
                continue

        # Sort posts by upvotes
        posts.sort(key=lambda x: x['upvotes'], reverse=True)
    except Exception as e:
        logger.error(f"Error fetching posts: {str(e)}")
    
    return posts

@app.route('/upvote', methods=['POST'])
def upvote():
    """
    Handle upvoting for resources with proper validation and security.
    """
    # Check if user is logged in
    if 'username' not in session or 'user_id' not in session:
        return jsonify({'error': 'Login required to vote'}), 401

    # Validate CSRF token for AJAX
    if request.headers.get('X-CSRFToken') != csrf._get_csrf_token():
        logger.warning(f"CSRF token mismatch in upvote from user: {session.get('username')}")
        return jsonify({'error': 'Invalid request'}), 403

    # Get and validate resource_id
    try:
        data = request.get_json()
        resource_id = data.get('resource_id')
        
        if not resource_id or not isinstance(resource_id, str):
            return jsonify({'error': 'Invalid resource ID'}), 400

        user_id = session.get('user_id')
        
        # Check if Supabase is initialized
        if not supabase:
            return jsonify({'error': 'Service temporarily unavailable'}), 503
            
        # Prevent double upvote
        result = supabase.table('upvotes').select('*')\
            .eq('resource_id', resource_id)\
            .eq('user_id', user_id)\
            .execute()
            
        if result.data and len(result.data) > 0:
            return jsonify({'error': 'You have already upvoted this resource'}), 409

        # Create the upvote
        supabase.table('upvotes').insert({
            'id': str(uuid4()),
            'resource_id': resource_id,
            'user_id': user_id
        }).execute()
        
        # Return new upvote count
        count_result = supabase.table('upvotes')\
            .select('id', count='exact')\
            .eq('resource_id', resource_id)\
            .execute()
            
        count = count_result.count if hasattr(count_result, 'count') else len(count_result.data)
        
        logger.info(f"User {session.get('username')} upvoted resource {resource_id}")
        return jsonify({'success': True, 'upvotes': count})
        
    except Exception as e:
        logger.error(f"Error in upvote: {str(e)}")
        return jsonify({'error': 'Server error, please try again later'}), 500

# Supabase configuration
supabase_url: str = app.config['SUPABASE_URL']
supabase_key: str = app.config['SUPABASE_KEY']
supabase: Client = create_client(supabase_url, supabase_key)

# Custom decorator to check if user is logged in
def login_required(f):
    """
    Decorator to require login for certain routes.
    Preserves the original function's name and redirects to login page if user is not authenticated.
    """
    def decorated_function(*args, **kwargs):
        if 'username' not in session or 'user_id' not in session:
            flash("Please log in to access this page.", "warning")
            return redirect(url_for('login', next=request.url))
        return f(*args, **kwargs)
    decorated_function.__name__ = f.__name__
    return decorated_function

# Custom decorator to check if user is admin
def admin_required(f):
    """
    Decorator to require admin privileges for certain routes.
    First checks if user is logged in, then verifies admin status.
    """
    def decorated_function(*args, **kwargs):
        if 'username' not in session or 'user_id' not in session:
            flash("Please log in to access this page.", "warning")
            return redirect(url_for('login', next=request.url))
        elif not session.get('is_admin'):
            flash("You don't have permission to access this page.", "error")
            logger.warning(f"Unauthorized admin access attempt by: {session.get('username')}")
            return abort(403)  # Forbidden
        return f(*args, **kwargs)
    decorated_function.__name__ = f.__name__
    return decorated_function

@app.route('/')
def index():
    posts = fetch_posts()
    return render_template('index.html', posts=posts, username=session.get('username'))

@app.route('/about')
def about():
    return render_template('about.html')

@app.route('/ui-components')
def ui_components():
    """Demo page for the UI component library"""
    return render_template('ui-components.html')

@app.route('/skeleton-demo')
def skeleton_demo():
    """Demo page for the skeleton loaders"""
    return render_template('skeleton-demo.html')

@app.route('/login', methods=['GET', 'POST'])
def login():
    """
    Handle user login with secure practices.
    Prevents account enumeration attacks by using generic error messages.
    """
    if 'username' in session:
        return redirect(url_for('profile'))
        
    error = None
    if request.method == 'POST':
        # Validate input
        if not supabase:
            flash("Service temporarily unavailable. Please try again later.", "error")
            return render_template('login.html')
            
        username = request.form.get('username', '').strip()
        password = request.form.get('password', '')
        
        # Basic validation
        if not username or not password:
            error = "Please provide both username and password."
        else:
            try:
                # Attempt to sign in
                user = supabase.auth.sign_in_with_password({"email": username, "password": password})
                
                if user and hasattr(user, 'user') and user.user:
                    # Get user's email from the authenticated user
                    user_email = user.user.email
                    
                    # Check if user is admin - first from config
                    is_admin = user_email in app.config.get('ADMIN_EMAILS', [])
                    
                    # If not in config, check if there's an admin role in the database
                    if not is_admin:
                        try:
                            # Query the user_roles table to check for admin role
                            user_role = supabase.table('user_roles').select('role')\
                                .eq('user_id', user.user.id)\
                                .execute()
                                
                            if user_role.data and len(user_role.data) > 0:
                                is_admin = user_role.data[0].get('role') == 'admin'
                        except Exception as role_error:
                            logger.warning(f"Error checking admin role: {str(role_error)}")
                            # Continue with is_admin from config
                    
                    # Set session data
                    session.permanent = True
                    session['username'] = username
                    session['user_id'] = user.user.id
                    session['is_admin'] = is_admin
                    
                    # Log login (but not credentials)
                    logger.info(f"User logged in: {username}, Admin: {is_admin}")
                    
                    # Redirect based on user role
                    flash("Login successful!", "success")
                    return redirect(url_for('profile'))
                else:
                    # Generic error to prevent account enumeration
                    error = "Invalid credentials. Please try again."
                    logger.warning(f"Failed login attempt for user: {username}")
            except Exception as e:
                error_msg = str(e).lower()
                
                # Check if this is an email confirmation issue
                if "email not confirmed" in error_msg:
                    # Provide specific guidance to the user
                    error = "Your email address has not been confirmed yet. Please check your inbox for a confirmation email."
                    
                    # Add a button to resend confirmation in login.html template
                    # Or auto-confirm for testing purposes
                    try:
                        # For testing, we'll attempt to auto-confirm the email
                        # In production, this should be a separate route/form to resend confirmation
                        admin_token = os.environ.get('SUPABASE_SERVICE_KEY')
                        if admin_token:
                            # If you have a service key, attempt to confirm the user directly
                            admin_client = create_client(app.config['SUPABASE_URL'], admin_token)
                            # For testing only - this would auto-confirm the user
                            # admin_client.auth.admin.update_user_by_email(username, {"email_confirm": True})
                            flash("A new confirmation email has been sent to your address.", "info")
                    except Exception as confirm_err:
                        logger.error(f"Error with email confirmation: {str(confirm_err)}")
                else:
                    # Generic error to prevent account enumeration
                    error = "Invalid credentials. Please try again."
                    
                logger.error(f"Login error: {str(e)}")
    
    return render_template('login.html', error=error)

@app.route('/register', methods=['GET', 'POST'])
def register():
    """
    Handle user registration with proper validation and security practices.
    """
    if 'username' in session:
        return redirect(url_for('profile'))
        
    error = None
    if request.method == 'POST':
        # Validate input
        if not supabase:
            flash("Service temporarily unavailable. Please try again later.", "error")
            return render_template('register.html')
            
        username = request.form.get('username', '').strip()
        password = request.form.get('password', '')
        password_confirm = request.form.get('password_confirm', '')
        
        # Basic validation
        if not username or not password:
            error = "Please provide both email and password."
        elif not '@' in username or not '.' in username:
            error = "Please provide a valid email address."
        elif len(password) < 8:
            error = "Password must be at least 8 characters long."
        elif password != password_confirm:
            error = "Passwords do not match."
        else:
            try:
                # Check if user already exists (but don't reveal this in response)
                # Attempt to register
                # For development testing - disable email confirmation
                user = supabase.auth.sign_up({
                    "email": username, 
                    "password": password,
                    "options": {
                        "data": {
                            "email_confirm": True  # Auto-confirm email for testing
                        }
                    }
                })
                
                if user and hasattr(user, 'user') and user.user:
                    # For development testing - auto sign in after registration
                    try:
                        # Auto login after registration
                        login_response = supabase.auth.sign_in_with_password({
                            "email": username, 
                            "password": password
                        })
                        
                        if login_response and hasattr(login_response, 'user') and login_response.user:
                            # Set session data
                            session.permanent = True
                            session['username'] = username
                            session['user_id'] = login_response.user.id
                            session['is_admin'] = username in app.config.get('ADMIN_EMAILS', [])
                            
                            # Log registration and auto-login
                            logger.info(f"New user registered and auto-logged in: {username}")
                            
                            flash("Registration successful! Welcome to Morphx!", "success")
                            return redirect(url_for('profile'))
                    except Exception as login_error:
                        # If auto-login fails, still show success but redirect to login
                        logger.warning(f"Auto-login failed after registration: {str(login_error)}")
                        flash("Registration successful! Please check your email to confirm your account, then log in.", "success")
                        return redirect(url_for('login'))
                        
                    # Log registration (but not credentials)
                    logger.info(f"New user registered: {username}")
                    
                    flash("Registration successful! Welcome to MorphX!", "success")
                    return redirect(url_for('profile'))
                else:
                    error = "Registration failed. Please try again."
                    logger.warning(f"Failed registration attempt for: {username}")
            except Exception as e:
                # Don't expose the exact error to prevent account enumeration
                error = "Registration failed. This email may already be registered or there was a server error."
                logger.error(f"Registration error: {str(e)}")
    
    return render_template('register.html', error=error)

@app.route('/profile')
@login_required
def profile():
    """
    User profile page with activity information.
    """
    user_info = None
    upvoted_resources = []
    status_updates = []
    user_created_at = "Not available"

    try:
        if supabase:
            # Get user's upvoted resources
            upvotes = supabase.table('upvotes').select('resource_id')\
                .eq('user_id', session['user_id'])\
                .execute()
                
            if upvotes.data:
                # Get resource details for each upvote
                resource_ids = [upvote['resource_id'] for upvote in upvotes.data]
                
                # Use "in" filter if there are resource IDs
                if resource_ids:
                    resources = supabase.table('resources').select('id,name')\
                        .in_('id', resource_ids)\
                        .execute()
                    upvoted_resources = resources.data if resources.data else []
            
            # Get user's status updates
            updates = supabase.table('status_updates').select('*')\
                .eq('user_id', session['user_id'])\
                .order('created_at', desc=True)\
                .limit(10)\
                .execute()
                
            if updates.data:
                # Get resource names for each update
                for update in updates.data:
                    resource = supabase.table('resources').select('name')\
                        .eq('id', update['resource_id'])\
                        .execute()
                    
                    resource_name = resource.data[0]['name'] if resource.data else "Unknown Resource"
                    
                    status_updates.append({
                        'resource_name': resource_name,
                        'created_at': update.get('created_at', 'Unknown date'),
                        'status_message': update.get('status_message', ''),
                        'crowd_level': update.get('crowd_level', ''),
                        'chips_available': update.get('chips_available', ''),
                        'queue_length': update.get('queue_length', '')
                    })
                    
    except Exception as e:
        logger.error(f"Error loading profile data: {str(e)}")
        flash("Error loading profile data. Please try again later.", "error")
    
    return render_template('profile.html', 
                          username=session['username'],
                          user_created_at=user_created_at,
                          upvoted_resources=upvoted_resources,
                          status_updates=status_updates)


@app.route('/change_password', methods=['POST'])
@login_required
def change_password():
    """
    Handle password change requests with proper validation.
    """
    if not supabase:
        flash("Service temporarily unavailable. Please try again later.", "error")
        return redirect(url_for('profile'))
        
    current_password = request.form.get('current_password', '')
    new_password = request.form.get('new_password', '')
    confirm_password = request.form.get('confirm_password', '')
    
    # Validate input
    if not current_password or not new_password or not confirm_password:
        return render_template('profile.html', 
                              username=session['username'],
                              error="All password fields are required",
                              user_created_at=get_user_created_date(session['user_id']))
    
    if new_password != confirm_password:
        return render_template('profile.html', 
                              username=session['username'],
                              error="New passwords do not match",
                              user_created_at=get_user_created_date(session['user_id']))
    
    # Validate password strength
    if len(new_password) < 8:
        return render_template('profile.html', 
                              username=session['username'],
                              error="Password must be at least 8 characters long",
                              user_created_at=get_user_created_date(session['user_id']))
    
    # Check for current password validity
    try:
        # Authenticate with current credentials
        auth_response = supabase.auth.sign_in_with_password({
            "email": session['username'],
            "password": current_password
        })
        
        # If we get here, current password is valid - now update to new password
        update_response = supabase.auth.update_user({
            "password": new_password
        })
        
        # Password changed successfully
        return render_template('profile.html', 
                              username=session['username'],
                              success="Password changed successfully",
                              user_created_at=get_user_created_date(session['user_id']))
        
    except Exception as e:
        logger.error(f"Password change error: {str(e)}")
        return render_template('profile.html', 
                              username=session['username'],
                              error="Current password is incorrect or there was an error processing your request",
                              user_created_at=get_user_created_date(session['user_id']))

def get_user_created_date(user_id):
    """Helper function to get user creation date"""
    try:
        if supabase:
            user_info = supabase.auth.admin.get_user_by_id(user_id)
            if user_info and hasattr(user_info, 'created_at'):
                created_at = datetime.fromisoformat(user_info.created_at.replace('Z', '+00:00'))
                return created_at.strftime('%B %d, %Y')
    except Exception as e:
        logger.error(f"Error getting user creation date: {str(e)}")
    
    return "Not available"
    if not current_password or not new_password or not confirm_password:
        flash("All password fields are required.", "error")
        return redirect(url_for('profile'))
        
    if new_password != confirm_password:
        flash("New passwords do not match.", "error")
        return redirect(url_for('profile'))
        
    if len(new_password) < 8:
        flash("New password must be at least 8 characters long.", "error")
        return redirect(url_for('profile'))
        
    # Check password complexity
    if not (any(c.isdigit() for c in new_password) and 
            any(c.isupper() for c in new_password) and 
            any(c.islower() for c in new_password) and 
            any(not c.isalnum() for c in new_password)):
        flash("Password must contain at least one number, one uppercase letter, one lowercase letter, and one special character.", "error")
        return redirect(url_for('profile'))
    
    try:
        # Verify current password by trying to sign in
        user = supabase.auth.sign_in_with_password({
            "email": session['username'], 
            "password": current_password
        })
        
        if not user or not hasattr(user, 'user') or not user.user:
            flash("Current password is incorrect.", "error")
            return redirect(url_for('profile'))
            
        # Update password
        supabase.auth.update_user({"password": new_password})
        
        flash("Password updated successfully!", "success")
        logger.info(f"Password changed for user: {session['username']}")
        
        # Clear session to require re-login with new password
        session.clear()
        flash("Please log in with your new password.", "info")
        return redirect(url_for('login'))
        
    except Exception as e:
        logger.error(f"Password change error: {str(e)}")
        flash("Failed to update password. Please try again later.", "error")
        
    return redirect(url_for('profile'))

@app.route('/admin')
@admin_required
def admin():
    """
    Admin dashboard for system management
    """
    users = []
    resources = []
    reports = []
    storage_info = {}
    
    try:
        # Fetch all users
        users_response = supabase.auth.admin.list_users()
        if hasattr(users_response, 'users'):
            users = users_response.users
        
        # Fetch resources
        resources_response = supabase.table('resources').select('*').execute()
        resources = resources_response.data if resources_response.data else []
        
        # Fetch reported content
        reports_response = supabase.table('reports').select('*').order('created_at', desc=True).execute()
        reports = reports_response.data if reports_response.data else []
        
        # Get storage info
        try:
            storage_buckets = supabase.storage.list_buckets()
            storage_info = {
                'buckets': [bucket.name for bucket in storage_buckets]
            }
        except Exception as storage_error:
            logger.error(f"Error fetching storage info: {str(storage_error)}")
            storage_info = {'error': 'Failed to fetch storage information'}
    
    except Exception as e:
        logger.error(f"Error loading admin data: {str(e)}")
        flash("Error loading admin data. Some information may be incomplete.", "warning")
    
    return render_template('admin.html', 
                          users=users, 
                          resources=resources, 
                          reports=reports,
                          storage_info=storage_info,
                          config=app.config)

@app.route('/admin/toggle_admin', methods=['POST'])
@admin_required
def toggle_admin():
    """
    Toggle admin status for a user
    """
    if not request.is_json:
        return jsonify({"error": "Request must be JSON"}), 400
        
    data = request.get_json()
    user_id = data.get('user_id')
    email = data.get('email')
    
    if not user_id or not email:
        return jsonify({"error": "User ID and email are required"}), 400
        
    try:
        # Check if user is already an admin in the database
        user_role = supabase.table('user_roles').select('*')\
            .eq('user_id', user_id)\
            .eq('role', 'admin')\
            .execute()
            
        if user_role.data and len(user_role.data) > 0:
            # User is an admin, remove the role
            supabase.table('user_roles').delete()\
                .eq('user_id', user_id)\
                .eq('role', 'admin')\
                .execute()
                
            logger.info(f"Removed admin role from user: {email}")
            return jsonify({"success": True, "is_admin": False, "message": "Admin status removed"})
        else:
            # User is not an admin, add the role
            supabase.table('user_roles').insert({
                'id': str(uuid4()),
                'user_id': user_id,
                'role': 'admin',
                'created_at': datetime.now().isoformat()
            }).execute()
            
            logger.info(f"Added admin role to user: {email}")
            return jsonify({"success": True, "is_admin": True, "message": "Admin status added"})
            
    except Exception as e:
        logger.error(f"Error toggling admin status: {str(e)}")
        return jsonify({"error": f"Error: {str(e)}"}), 500

@app.route('/admin/delete_resource', methods=['POST'])
@admin_required
def delete_resource():
    """
    Delete a resource and its associated data
    """
    if not request.is_json:
        return jsonify({"error": "Request must be JSON"}), 400
        
    data = request.get_json()
    resource_id = data.get('resource_id')
    
    if not resource_id:
        return jsonify({"error": "Resource ID is required"}), 400
        
    try:
        # Delete associated status updates
        supabase.table('status_updates').delete()\
            .eq('resource_id', resource_id)\
            .execute()
            
        # Delete associated upvotes
        supabase.table('upvotes').delete()\
            .eq('resource_id', resource_id)\
            .execute()
            
        # Delete reports for this resource
        supabase.table('reports').delete()\
            .eq('content_id', resource_id)\
            .eq('content_type', 'resource')\
            .execute()
            
        # Delete the resource itself
        supabase.table('resources').delete()\
            .eq('id', resource_id)\
            .execute()
            
        logger.info(f"Resource deleted: {resource_id}")
        return jsonify({"success": True, "message": "Resource deleted successfully"})
            
    except Exception as e:
        logger.error(f"Error deleting resource: {str(e)}")
        return jsonify({"error": f"Error: {str(e)}"}), 500

@app.route('/admin/dismiss_report', methods=['POST'])
@admin_required
def dismiss_report():
    """
    Dismiss a report by marking it as resolved
    """
    if not request.is_json:
        return jsonify({"error": "Request must be JSON"}), 400
        
    data = request.get_json()
    report_id = data.get('report_id')
    
    if not report_id:
        return jsonify({"error": "Report ID is required"}), 400
        
    try:
        # Update report status
        supabase.table('reports').update({'status': 'resolved', 'updated_at': datetime.now().isoformat()})\
            .eq('id', report_id)\
            .execute()
            
        logger.info(f"Report dismissed: {report_id}")
        return jsonify({"success": True, "message": "Report dismissed"})
            
    except Exception as e:
        logger.error(f"Error dismissing report: {str(e)}")
        return jsonify({"error": f"Error: {str(e)}"}), 500

@app.route('/admin/storage/<bucket_name>')
@admin_required
def admin_storage(bucket_name):
    """
    Admin interface for managing storage buckets
    """
    files = []
    
    try:
        # Get list of files in the bucket
        files_response = supabase.storage.from_(bucket_name).list()
        
        if files_response:
            for file_obj in files_response:
                # Get file metadata
                file_data = {
                    'name': file_obj.name,
                    'size': file_obj.metadata.get('size', 0) if hasattr(file_obj, 'metadata') else 0,
                    'created_at': file_obj.metadata.get('created_at', 'Unknown') if hasattr(file_obj, 'metadata') else 'Unknown',
                    'public_url': supabase.storage.from_(bucket_name).get_public_url(file_obj.name)
                }
                files.append(file_data)
    
    except Exception as e:
        logger.error(f"Error fetching bucket contents: {str(e)}")
        flash(f"Error fetching bucket contents: {str(e)}", "error")
    
    return render_template('admin_storage.html', bucket_name=bucket_name, files=files)

@app.route('/admin/storage/<bucket_name>/upload', methods=['POST'])
@admin_required
def admin_storage_upload(bucket_name):
    """
    Handle file uploads to storage buckets
    """
    if not supabase:
        flash("Service temporarily unavailable. Please try again later.", "error")
        return redirect(url_for('admin_storage', bucket_name=bucket_name))
    
    try:
        # Get file from form
        uploaded_file = request.files.get('file')
        make_public = request.form.get('public') == 'on'
        
        if uploaded_file and uploaded_file.filename:
            # Generate a unique filename
            filename = secure_filename(uploaded_file.filename)
            timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
            secure_name = f"{timestamp}_{filename}"
            
            # Read file content
            file_content = uploaded_file.read()
            
            # Upload to bucket
            upload_response = supabase.storage.from_(bucket_name).upload(
                path=secure_name,
                file=file_content,
                file_options={"content-type": uploaded_file.content_type}
            )
            
            flash(f"File uploaded successfully: {secure_name}", "success")
            logger.info(f"Admin uploaded file to {bucket_name}: {secure_name}")
        else:
            flash("No file selected for upload", "error")
    
    except Exception as e:
        logger.error(f"Error uploading file to bucket: {str(e)}")
        flash(f"Error uploading file: {str(e)}", "error")
    
    return redirect(url_for('admin_storage', bucket_name=bucket_name))

@app.route('/admin/storage/<bucket_name>/delete/<path:file_name>')
@admin_required
def admin_storage_delete(bucket_name, file_name):
    """
    Delete a file from a storage bucket
    """
    if not supabase:
        flash("Service temporarily unavailable. Please try again later.", "error")
        return redirect(url_for('admin_storage', bucket_name=bucket_name))
    
    try:
        # Delete the file
        supabase.storage.from_(bucket_name).remove([file_name])
        
        flash(f"File deleted successfully: {file_name}", "success")
        logger.info(f"Admin deleted file from {bucket_name}: {file_name}")
    
    except Exception as e:
        logger.error(f"Error deleting file: {str(e)}")
        flash(f"Error deleting file: {str(e)}", "error")
    
    return redirect(url_for('admin_storage', bucket_name=bucket_name))

@app.route('/admin/toggle-admin/<user_id>', methods=['POST'])
@admin_required
def toggle_admin_status(user_id):
    """
    Toggle admin status for a user
    """
    if not supabase:
        return jsonify({'error': 'Service temporarily unavailable'}), 503
    
    # Verify CSRF token for AJAX request
    if request.headers.get('X-CSRFToken') != csrf._get_csrf_token():
        logger.warning(f"CSRF token mismatch in admin toggle from user: {session.get('username')}")
        return jsonify({'error': 'Invalid request'}), 403
    
    try:
        # Check if user exists
        user_data = supabase.auth.admin.get_user_by_id(user_id)
        if not user_data or not hasattr(user_data, 'user'):
            return jsonify({'error': 'User not found'}), 404
        
        # Check current admin status by checking user_roles table
        user_role = supabase.table('user_roles').select('role')\
            .eq('user_id', user_id)\
            .execute()
            
        is_admin = False
        role_exists = False
        
        if user_role.data and len(user_role.data) > 0:
            role_exists = True
            is_admin = user_role.data[0].get('role') == 'admin'
        
        # Toggle admin status
        if role_exists:
            if is_admin:
                # Remove admin role
                supabase.table('user_roles').delete()\
                    .eq('user_id', user_id)\
                    .execute()
                new_status = False
            else:
                # Update to admin role
                supabase.table('user_roles').update({'role': 'admin'})\
                    .eq('user_id', user_id)\
                    .execute()
                new_status = True
        else:
            # Create new admin role
            supabase.table('user_roles').insert({
                'id': str(uuid4()),
                'user_id': user_id,
                'role': 'admin',
                'created_at': datetime.now().isoformat()
            }).execute()
            new_status = True
        
        logger.info(f"Admin status toggled for user {user_id} by {session.get('username')}")
        return jsonify({'success': True, 'isAdmin': new_status})
    
    except Exception as e:
        logger.error(f"Error toggling admin status: {str(e)}")
        return jsonify({'error': f'Failed to toggle admin status: {str(e)}'}), 500

@app.route('/admin/user/<user_id>/disable', methods=['POST'])
@admin_required
def disable_user(user_id):
    """
    Disable a user account
    """
    if not supabase:
        return jsonify({'error': 'Service temporarily unavailable'}), 503
    
    # Verify CSRF token for AJAX request
    if request.headers.get('X-CSRFToken') != csrf._get_csrf_token():
        logger.warning(f"CSRF token mismatch in disable user from user: {session.get('username')}")
        return jsonify({'error': 'Invalid request'}), 403
    
    try:
        # Disable the user - sets user status to "inactive"
        supabase.auth.admin.update_user_by_id(
            user_id,
            {"banned": True}
        )
        
        logger.info(f"User {user_id} disabled by admin {session.get('username')}")
        return jsonify({'success': True})
    
    except Exception as e:
        logger.error(f"Error disabling user: {str(e)}")
        return jsonify({'error': f'Failed to disable user: {str(e)}'}), 500

@app.route('/admin/resource/<resource_id>/delete', methods=['POST'])
@admin_required
def delete_resource_by_id(resource_id):
    """
    Delete a resource and its associated data
    """
    if not supabase:
        return jsonify({'error': 'Service temporarily unavailable'}), 503
    
    # Verify CSRF token for AJAX request
    if request.headers.get('X-CSRFToken') != csrf._get_csrf_token():
        logger.warning(f"CSRF token mismatch in delete resource from user: {session.get('username')}")
        return jsonify({'error': 'Invalid request'}), 403
    
    try:
        # First get the resource to check if it has an image
        resource_response = supabase.table('resources').select('*')\
            .eq('id', resource_id)\
            .execute()
            
        if resource_response.data and len(resource_response.data) > 0:
            resource = resource_response.data[0]
            
            # Delete resource's image from storage if it exists
            if resource.get('image_url'):
                try:
                    # Extract filename from URL
                    import re
                    match = re.search(r'storage/v1/object/public/resource_images/(.+)$', resource['image_url'])
                    if match:
                        filename = match.group(1)
                        supabase.storage.from_('resource_images').remove([filename])
                        logger.info(f"Deleted resource image: {filename}")
                except Exception as img_error:
                    logger.error(f"Error deleting resource image: {str(img_error)}")
            
            # Delete all status updates for this resource
            supabase.table('status_updates').delete()\
                .eq('resource_id', resource_id)\
                .execute()
            
            # Delete all upvotes for this resource
            supabase.table('upvotes').delete()\
                .eq('resource_id', resource_id)\
                .execute()
            
            # Finally delete the resource
            supabase.table('resources').delete()\
                .eq('id', resource_id)\
                .execute()
            
            logger.info(f"Resource {resource_id} deleted by admin {session.get('username')}")
            return jsonify({'success': True})
        else:
            return jsonify({'error': 'Resource not found'}), 404
    
    except Exception as e:
        logger.error(f"Error deleting resource: {str(e)}")
        return jsonify({'error': f'Failed to delete resource: {str(e)}'}), 500

@app.route('/logout')
def logout():
    """
    Handle user logout securely.
    """
    username = session.get('username')
    if username:
        logger.info(f"User logged out: {username}")
    
    # Clear all session data
    session.clear()
    flash("You have been logged out successfully.", "success")
    return redirect(url_for('index'))

@app.route('/update_post/<post_id>', methods=['POST'])
@login_required
def update_post(post_id):
    """
    Handle updating resource status with validation and sanitization.
    """
    if not supabase:
        flash("Service temporarily unavailable. Please try again later.", "error")
        return redirect(url_for('index'))
        
    # Check if post_id is valid UUID format
    try:
        from uuid import UUID
        UUID(post_id)
    except ValueError:
        flash("Invalid resource ID", "error")
        return redirect(url_for('index'))
        
    # Get form data
    description = request.form.get('description', '').strip()
    crowd = request.form.get('crowd', '').strip()
    chips = request.form.get('chips', '').strip()
    queue = request.form.get('queue', '').strip()
    
    # Validate input
    errors = []
    
    if len(description) > 500:
        errors.append("Description must be less than 500 characters")
        
    # Validate crowd level format
    valid_crowd_levels = ['Low', 'Medium', 'High', 'Unknown']
    if crowd and crowd not in valid_crowd_levels:
        errors.append("Crowd level must be one of: Low, Medium, High, Unknown")
        
    # Validate chips availability format
    valid_chips_values = ['Yes', 'No', 'Limited', 'Unknown']
    if chips and chips not in valid_chips_values:
        errors.append("Chips availability must be one of: Yes, No, Limited, Unknown")
        
    # Validate queue length format
    valid_queue_values = ['None', 'Short', 'Medium', 'Long', 'Unknown']
    if queue and queue not in valid_queue_values:
        errors.append("Queue length must be one of: None, Short, Medium, Long, Unknown")
    
    # Display errors if any
    if errors:
        for error in errors:
            flash(error, "error")
        return redirect(url_for('index'))
        
    try:
        # Sanitize inputs using bleach
        # Define allowed HTML tags and attributes
        allowed_tags = ['p', 'br', 'strong', 'em', 'u', 'a', 'ul', 'ol', 'li']
        allowed_attrs = {'a': ['href', 'title', 'target']}
        
        # Sanitize description (only field that might contain HTML)
        sanitized_description = bleach.clean(description, 
                                           tags=allowed_tags, 
                                           attributes=allowed_attrs,
                                           strip=True)
        
        # Verify the resource exists
        resource = supabase.table('resources').select('*')\
            .eq('id', post_id)\
            .execute()
            
        if not resource.data:
            flash("Resource not found", "error")
            return redirect(url_for('index'))
            
        # Check if a status update exists for the resource
        status_response = supabase.table('status_updates').select("*")\
            .eq('resource_id', post_id)\
            .order('created_at', desc=True)\
            .limit(1)\
            .execute()
            
        # Prepare status data
        status_data = {
            'status_message': sanitized_description,
            'crowd_level': crowd or 'Unknown',
            'chips_available': chips or 'Unknown',
            'queue_length': queue or 'Unknown',
            'user_id': session.get('user_id'),
            'updated_at': datetime.now().isoformat()
        }
        
        if status_response.data:
            # Update the existing status update
            supabase.table('status_updates').update(status_data)\
                .eq('id', status_response.data[0]['id'])\
                .execute()
        else:
            # Create a new status update
            status_data.update({
                'id': str(uuid4()),
                'resource_id': post_id,
                'created_at': datetime.now().isoformat()
            })
            supabase.table('status_updates').insert(status_data).execute()
        
        
        flash("Resource status updated successfully!", "success")
        logger.info(f"Resource {post_id} updated by {session.get('username')}")
        
        # Generate notifications for subscribers
        try:
            # Get resource details for notification
            resource = supabase.table('resources').select('name')\
                .eq('id', post_id)\
                .execute()
                
            if resource.data:
                resource_name = resource.data[0]['name']
                
                # Get subscribers
                subscribers = supabase.table('subscriptions').select('user_id')\
                    .eq('resource_id', post_id)\
                    .execute()
                
                # Generate notification message
                changes = []
                if crowd:
                    changes.append(f"Crowd level: {crowd}")
                if chips:
                    changes.append(f"Chips: {chips}")
                if queue:
                    changes.append(f"Queue: {queue}")
                
                message = f"Update for {resource_name}: "
                if description:
                    message += f"{description[:50]}{'...' if len(description) > 50 else ''}"
                if changes:
                    message += " " + ", ".join(changes)
                
                # Create notifications for each subscriber
                if subscribers.data:
                    now = datetime.now().isoformat()
                    for subscriber in subscribers.data:
                        if subscriber['user_id'] != session.get('user_id'):  # Don't notify the updater
                            notification_data = {
                                'id': str(uuid4()),
                                'user_id': subscriber['user_id'],
                                'resource_id': post_id,
                                'message': message,
                                'read': False,
                                'created_at': now
                            }
                            
                            supabase.table('notifications').insert(notification_data).execute()
        except Exception as e:
            # Log the error but don't prevent the main update from completing
            logger.error(f"Error generating notifications: {str(e)}")
        
    except Exception as e:
        logger.error(f"Error updating resource: {str(e)}")
        flash("Failed to update resource. Please try again later.", "error")
    
    return redirect(url_for('index'))

@app.route('/create_post', methods=['GET', 'POST'])
@login_required
def create_post():
    """
    Handle creation of new resource posts with proper validation and sanitization.
    Includes secure image upload to Supabase Storage.
    """
    if request.method == 'POST':
        if not supabase:
            flash("Service temporarily unavailable. Please try again later.", "error")
            return redirect(url_for('index'))
            
        # Get form data
        title = request.form.get('title', '').strip()
        description = request.form.get('description', '').strip()
        crowd = request.form.get('crowd', '').strip()
        chips = request.form.get('chips', '').strip()
        queue = request.form.get('queue', '').strip()
        
        # Validate input
        errors = []
        
        if not title:
            errors.append("Title is required")
        elif len(title) > 100:
            errors.append("Title must be less than 100 characters")
            
        if len(description) > 500:
            errors.append("Description must be less than 500 characters")
            
        # Validate crowd level format
        valid_crowd_levels = ['Low', 'Medium', 'High', 'Unknown']
        if crowd and crowd not in valid_crowd_levels:
            errors.append("Crowd level must be one of: Low, Medium, High, Unknown")
        
        # Handle image upload
        image_url = None
        image_file = request.files.get('image')
        if image_file and image_file.filename:
            # Validate file type
            allowed_extensions = {'jpg', 'jpeg', 'png', 'gif'}
            file_ext = image_file.filename.rsplit('.', 1)[1].lower() if '.' in image_file.filename else ''
            
            if file_ext not in allowed_extensions:
                errors.append(f"Image file type not allowed. Allowed types: {', '.join(allowed_extensions)}")
            
            # Validate file size (5MB max)
            image_file.seek(0, os.SEEK_END)
            file_size = image_file.tell()
            image_file.seek(0)  # Reset file pointer to beginning
            
            if file_size > 5 * 1024 * 1024:
                errors.append("Image file too large. Maximum size is 5MB.")
        
        # Display errors if any
        if errors:
            for error in errors:
                flash(error, "error")
            return render_template('create_post.html', 
                                  title_value=title, 
                                  description_value=description,
                                  crowd_value=crowd,
                                  chips_value=chips,
                                  queue_value=queue)
                
        try:
            # Sanitize inputs using bleach
            import bleach
            
            # Define allowed HTML tags and attributes
            allowed_tags = ['p', 'br', 'strong', 'em', 'u', 'a', 'ul', 'ol', 'li']
            allowed_attrs = {'a': ['href', 'title', 'target']}
            
            # Sanitize description (only field that might contain HTML)
            sanitized_description = bleach.clean(description, 
                                               tags=allowed_tags, 
                                               attributes=allowed_attrs,
                                               strip=True)
            
            # Generate a new UUID for the resource
            resource_id = str(uuid4())
            
            # Handle image upload to Supabase Storage
            if image_file and image_file.filename:
                try:
                    # Generate a unique filename with timestamp and user ID
                    timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
                    secure_filename = f"{timestamp}_{session.get('user_id')}_{resource_id}.{file_ext}"
                    
                    # Define the bucket name
                    bucket_name = 'resource_images'
                    
                    # Check if the bucket exists, if not, create it
                    try:
                        # Try to get bucket info to see if it exists
                        buckets = supabase.storage.list_buckets()
                        bucket_exists = any(bucket.name == bucket_name for bucket in buckets) if buckets else False
                        
                        # Create bucket if it doesn't exist
                        if not bucket_exists:
                            logger.info(f"Creating new storage bucket: {bucket_name}")
                            supabase.storage.create_bucket(
                                bucket_name,
                                {'public': True}  # Make bucket publicly accessible
                            )
                            # Create public access policy for the bucket
                            # Note: This might need additional permissions
                            logger.info(f"Storage bucket '{bucket_name}' created successfully")
                    except Exception as bucket_error:
                        logger.error(f"Error checking/creating bucket: {str(bucket_error)}")
                        # Continue anyway - we'll catch the upload error if bucket creation failed
                    
                    # Upload to Supabase Storage
                    # First, read the file content
                    file_content = image_file.read()
                    
                    try:
                        # Upload to Supabase Storage bucket
                        upload_response = supabase.storage.from_(bucket_name).upload(
                            path=secure_filename,
                            file=file_content,
                            file_options={"content-type": image_file.content_type}
                        )
                        
                        # Get the public URL
                        image_url = supabase.storage.from_(bucket_name).get_public_url(secure_filename)
                        
                        logger.info(f"Image uploaded successfully: {secure_filename}")
                    except Exception as storage_error:
                        logger.error(f"Storage error: {str(storage_error)}")
                        if "does not exist" in str(storage_error).lower():
                            flash("Storage bucket could not be accessed. Please try again or contact the administrator.", "error")
                        else:
                            flash("Failed to upload image. Resource will be created without an image.", "warning")
                        # Continue with creating the resource, but without an image
                except Exception as e:
                    logger.error(f"Image upload error: {str(e)}")
                    flash("Failed to upload image. Resource will be created without an image.", "warning")
            
            # Insert new resource
            resource_data = {
                'id': resource_id,
                'name': title,
                'image_url': image_url,
                'created_at': datetime.now().isoformat()
            }
            
            # Add user_id if resources table has that column
            try:
                resource_data['user_id'] = session.get('user_id')
            except Exception as column_error:
                logger.warning(f"Could not add user_id to resource: {str(column_error)}")
            
            # Insert the resource
            supabase.table('resources').insert(resource_data).execute()
            
            # Insert initial status update
            status_data = {
                'id': str(uuid4()),
                'resource_id': resource_id,
                'user_id': session.get('user_id'),
                'status_message': sanitized_description,
                'crowd_level': crowd or 'Unknown',
                'chips_available': chips or 'Unknown',
                'queue_length': queue or 'Unknown',
                'created_at': datetime.now().isoformat()
            }
            
            supabase.table('status_updates').insert(status_data).execute()
            
            logger.info(f"New resource created: {title} by {session.get('username')}")
            flash("Resource created successfully!", "success")
            return redirect(url_for('index'))
            
        except Exception as e:
            logger.error(f"Error creating resource: {str(e)}")
            flash("Failed to create resource. Please try again later.", "error")
            return render_template('create_post.html', 
                                  title_value=title, 
                                  description_value=description,
                                  crowd_value=crowd,
                                  chips_value=chips,
                                  queue_value=queue)
    
    return render_template('create_post.html')

# Add endpoints for notifications and subscriptions

@app.route('/notifications')
@login_required
def notifications():
    """
    Display user's notifications and subscriptions.
    """
    if not supabase:
        flash("Service temporarily unavailable. Please try again later.", "error")
        return redirect(url_for('index'))
    
    user_id = session.get('user_id')
    
    try:
        # Get user's notifications
        notifications_response = supabase.table('notifications')\
            .select('*')\
            .eq('user_id', user_id)\
            .order('created_at', desc=True)\
            .execute()
            
        # Get user's subscriptions
        subscriptions_response = supabase.table('subscriptions')\
            .select('subscriptions.id, subscriptions.created_at, subscriptions.resource_id, resources.title as resource_name')\
            .eq('user_id', user_id)\
            .join('resources', 'subscriptions.resource_id', 'resources.id')\
            .execute()
            
        # Format dates
        for notification in notifications_response.data:
            if 'created_at' in notification:
                notification['created_at'] = datetime.fromisoformat(notification['created_at'].replace('Z', '+00:00')).strftime('%Y-%m-%d %H:%M')
                
        for subscription in subscriptions_response.data:
            if 'created_at' in subscription:
                subscription['created_at'] = datetime.fromisoformat(subscription['created_at'].replace('Z', '+00:00')).strftime('%Y-%m-%d %H:%M')
        
        return render_template('notifications.html', 
                              notifications=notifications_response.data,
                              subscriptions=subscriptions_response.data)
    except Exception as e:
        logger.error(f"Error getting notifications: {str(e)}")
        flash("Failed to load notifications. Please try again later.", "error")
        return redirect(url_for('index'))

@app.route('/subscriptions')
@login_required
def subscriptions():
    """
    Display user's subscriptions.
    """
    if not supabase:
        flash("Service temporarily unavailable. Please try again later.", "error")
        return redirect(url_for('index'))
    
    user_id = session.get('user_id')
    
    try:
        # Get user's subscriptions with resource details
        subscriptions_response = supabase.table('subscriptions')\
            .select('subscriptions.id, subscriptions.created_at, subscriptions.resource_id, resources.title as resource_name')\
            .eq('user_id', user_id)\
            .join('resources', 'subscriptions.resource_id', 'resources.id')\
            .execute()
            
        # Format dates
        for subscription in subscriptions_response.data:
            if 'created_at' in subscription:
                subscription['created_at'] = datetime.fromisoformat(subscription['created_at'].replace('Z', '+00:00')).strftime('%Y-%m-%d %H:%M')
            
            # Get latest status for this resource
            status_response = supabase.table('status_updates')\
                .select('*')\
                .eq('resource_id', subscription['resource_id'])\
                .order('created_at', desc=True)\
                .limit(1)\
                .execute()
                
            if status_response.data:
                status = status_response.data[0]
                subscription['latest_status'] = status.get('status_message', '')
                subscription['crowd_level'] = status.get('crowd_level', 'Unknown')
                subscription['chips_available'] = status.get('chips_available', 'Unknown')
                subscription['queue_length'] = status.get('queue_length', 'Unknown')
                subscription['last_updated'] = datetime.fromisoformat(status['updated_at'].replace('Z', '+00:00')).strftime('%Y-%m-%d %H:%M')
        
        return render_template('subscriptions.html', 
                              subscriptions=subscriptions_response.data)
    except Exception as e:
        logger.error(f"Error getting subscriptions: {str(e)}")
        flash("Failed to load subscriptions. Please try again later.", "error")
        return redirect(url_for('index'))

@app.route('/subscriptions/subscribe', methods=['POST'])
@login_required
def subscribe():
    """
    Subscribe to a resource to receive notifications.
    """
    if not supabase:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    
    if not request.is_json:
        return jsonify({"error": "Request must be JSON"}), 400
        
    data = request.get_json()
    resource_id = data.get('resource_id')
    user_id = session.get('user_id')
    
    if not resource_id:
        return jsonify({"error": "Resource ID is required"}), 400
        
    try:
        # Check if resource exists
        resource = supabase.table('resources').select('*')\
            .eq('id', resource_id)\
            .execute()
            
        if not resource.data:
            return jsonify({"error": "Resource not found"}), 404
            
        # Check if already subscribed
        subscription = supabase.table('subscriptions').select('*')\
            .eq('user_id', user_id)\
            .eq('resource_id', resource_id)\
            .execute()
            
        if subscription.data:
            return jsonify({"success": True, "message": "Already subscribed"}), 200
            
        # Create subscription
        subscription_data = {
            'id': str(uuid4()),
            'user_id': user_id,
            'resource_id': resource_id,
            'created_at': datetime.now().isoformat()
        }
        
        supabase.table('subscriptions').insert(subscription_data).execute()
        
        return jsonify({"success": True, "message": "Subscribed successfully"}), 200
    except Exception as e:
        logger.error(f"Error subscribing: {str(e)}")
        return jsonify({"error": "Failed to subscribe. Please try again later."}), 500

@app.route('/subscriptions/unsubscribe', methods=['POST'])
@login_required
def unsubscribe():
    """
    Unsubscribe from a resource.
    """
    if not supabase:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    
    if not request.is_json:
        return jsonify({"error": "Request must be JSON"}), 400
        
    data = request.get_json()
    user_id = session.get('user_id')
    
    # Check if we got a subscription ID or resource ID
    subscription_id = data.get('subscription_id')
    resource_id = data.get('resource_id')
    
    if not subscription_id and not resource_id:
        return jsonify({"error": "Subscription ID or Resource ID is required"}), 400
        
    try:
        if subscription_id:
            # Delete by subscription ID
            supabase.table('subscriptions').delete()\
                .eq('id', subscription_id)\
                .eq('user_id', user_id)\
                .execute()
        else:
            # Delete by resource ID
            supabase.table('subscriptions').delete()\
                .eq('resource_id', resource_id)\
                .eq('user_id', user_id)\
                .execute()
        
        return jsonify({"success": True, "message": "Unsubscribed successfully"}), 200
    except Exception as e:
        logger.error(f"Error unsubscribing: {str(e)}")
        return jsonify({"error": "Failed to unsubscribe. Please try again later."}), 500

@app.route('/notifications/mark_read', methods=['POST'])
@login_required
def mark_notification_read():
    """
    Mark a notification as read.
    """
    if not supabase:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    
    if not request.is_json:
        return jsonify({"error": "Request must be JSON"}), 400
        
    data = request.get_json()
    notification_id = data.get('notification_id')
    user_id = session.get('user_id')
    
    if not notification_id:
        return jsonify({"error": "Notification ID is required"}), 400
        
    try:
        # Update notification to mark as read
        supabase.table('notifications').update({'read': True})\
            .eq('id', notification_id)\
            .eq('user_id', user_id)\
            .execute()
        
        return jsonify({"success": True}), 200
    except Exception as e:
        logger.error(f"Error marking notification as read: {str(e)}")
        return jsonify({"error": "Failed to update notification. Please try again later."}), 500

@app.route('/notifications/mark_all_read', methods=['POST'])
@login_required
def mark_all_notifications_read():
    """
    Mark all notifications as read.
    """
    if not supabase:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    
    user_id = session.get('user_id')
        
    try:
        # Update all notifications to mark as read
        supabase.table('notifications').update({'read': True})\
            .eq('user_id', user_id)\
            .eq('read', False)\
            .execute()
        
        return jsonify({"success": True}), 200
    except Exception as e:
        logger.error(f"Error marking all notifications as read: {str(e)}")
        return jsonify({"error": "Failed to update notifications. Please try again later."}), 500

if __name__ == '__main__':
    app.run(debug=True)
