"""
Update Supabase database schema for Morphx 2.0 application.
Run this script to add necessary columns and tables.
"""

import os
import sys
from supabase import create_client
from config import Config

def update_schema():
    """Update Supabase schema to add necessary columns and tables"""
    
    # Load configuration
    config = Config()
    
    # Check if Supabase credentials are available
    if not config.SUPABASE_URL or not config.SUPABASE_KEY:
        print("Error: Supabase credentials not found in environment variables.")
        print("Please set SUPABASE_URL and SUPABASE_KEY environment variables.")
        sys.exit(1)
    
    # Initialize Supabase client
    supabase = create_client(config.SUPABASE_URL, config.SUPABASE_KEY)
    
    try:
        # Create storage bucket for resource images
        try:
            print("Creating 'resource_images' storage bucket...")
            supabase.storage.create_bucket(
                'resource_images',
                {'public': True}  # Make bucket publicly accessible
            )
            print("✓ Storage bucket created successfully")
        except Exception as e:
            if "already exists" in str(e).lower():
                print("✓ Storage bucket 'resource_images' already exists")
            else:
                print(f"! Warning: Could not create storage bucket: {str(e)}")
        
        # Check if tables exist and create/modify them as needed
        print("\nChecking database tables...")
        
        # Try to get a single row from resources table to check schema
        try:
            print("Checking 'resources' table schema...")
            resources = supabase.table('resources').select('*').limit(1).execute()
            print("✓ Resources table exists")
            
            # Check if user_id column exists
            has_user_id = False
            if resources.data and len(resources.data) > 0:
                has_user_id = 'user_id' in resources.data[0]
            
            if not has_user_id:
                print("Adding 'user_id' column to resources table...")
                # Execute raw SQL to add user_id column
                # Note: This requires proper permissions and may not work with default API keys
                # You might need to run this SQL directly in the Supabase dashboard SQL editor
                print("! Please run this SQL in your Supabase dashboard SQL editor:")
                print("ALTER TABLE resources ADD COLUMN user_id uuid;")
        except Exception as e:
            print(f"! Error checking resources table: {str(e)}")
        
        # Check for user_roles table
        try:
            print("\nChecking 'user_roles' table...")
            user_roles = supabase.table('user_roles').select('*').limit(1).execute()
            print("✓ user_roles table exists")
        except Exception as e:
            if "relation" in str(e).lower() and "does not exist" in str(e).lower():
                print("Creating 'user_roles' table...")
                print("! Please run this SQL in your Supabase dashboard SQL editor:")
                print("""
CREATE TABLE user_roles (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    role text not null,
    created_at timestamp default now()
);
                """)
            else:
                print(f"! Error checking user_roles table: {str(e)}")
        
        # Check for subscriptions table
        try:
            print("\nChecking 'subscriptions' table...")
            subscriptions = supabase.table('subscriptions').select('*').limit(1).execute()
            print("✓ subscriptions table exists")
        except Exception as e:
            if "relation" in str(e).lower() and "does not exist" in str(e).lower():
                print("Creating 'subscriptions' table...")
                print("! Please run this SQL in your Supabase dashboard SQL editor:")
                print("""
CREATE TABLE subscriptions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    resource_id uuid references resources(id),
    created_at timestamp default now()
);
                """)
            else:
                print(f"! Error checking subscriptions table: {str(e)}")
        
        # Check for notifications table
        try:
            print("\nChecking 'notifications' table...")
            notifications = supabase.table('notifications').select('*').limit(1).execute()
            print("✓ notifications table exists")
        except Exception as e:
            if "relation" in str(e).lower() and "does not exist" in str(e).lower():
                print("Creating 'notifications' table...")
                print("! Please run this SQL in your Supabase dashboard SQL editor:")
                print("""
CREATE TABLE notifications (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    resource_id uuid references resources(id),
    message text not null,
    read boolean default false,
    created_at timestamp default now()
);
                """)
            else:
                print(f"! Error checking notifications table: {str(e)}")
        
        # Check for reports table
        try:
            print("\nChecking 'reports' table...")
            reports = supabase.table('reports').select('*').limit(1).execute()
            print("✓ reports table exists")
        except Exception as e:
            if "relation" in str(e).lower() and "does not exist" in str(e).lower():
                print("Creating 'reports' table...")
                print("! Please run this SQL in your Supabase dashboard SQL editor:")
                print("""
CREATE TABLE reports (
    id uuid primary key default gen_random_uuid(),
    reporter_id uuid not null,
    content_id uuid not null,
    content_type text not null,
    reason text not null,
    description text,
    status text default 'pending',
    created_at timestamp default now(),
    updated_at timestamp default now()
);
                """)
            else:
                print(f"! Error checking reports table: {str(e)}")
                
        print("\n✅ Schema check completed!")
        print("Please run any necessary SQL commands in your Supabase dashboard SQL editor.")
        print("Once complete, restart your Flask application.")
        
    except Exception as e:
        print(f"Error updating schema: {str(e)}")
        sys.exit(1)

if __name__ == "__main__":
    update_schema()