import os
import secrets
from dotenv import load_dotenv

# Load environment variables from .env file if it exists
load_dotenv()

class Config:
    # Generate a secure random key if not provided in environment
    SECRET_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNrcXJhdGlqdHNwaHVhdXB5b2JtIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODA4MTA0MSwiZXhwIjoyMDczNjU3MDQxfQ.pamyNcqnPwfCA5oI0z0S_Az7KUL6yNFozKEANqKlQoo"
    
    # Supabase configuration - must be provided in environment variables
    SUPABASE_URL = "https://skqratijtsphuaupyobm.supabase.co"
    SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNrcXJhdGlqdHNwaHVhdXB5b2JtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTgwODEwNDEsImV4cCI6MjA3MzY1NzA0MX0.QRoyNLRPlI0CGZGAV7ThrHrc1vv71YdfczMUcfrPUsg"
    
    # Session configuration for added security
    SESSION_TYPE = 'filesystem'
    SESSION_PERMANENT = False
    SESSION_USE_SIGNER = True
    SESSION_COOKIE_SECURE = os.environ.get('FLASK_ENV') == 'production'
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = 'Lax'
    
    # Admin configuration
    ADMIN_EMAILS = os.environ.get('ADMIN_EMAILS', '').split(',')
    
    # Check if critical configuration is available
    @classmethod
    def check_config(cls):
        missing = []
        if not cls.SUPABASE_URL:
            missing.append('SUPABASE_URL')
        if not cls.SUPABASE_KEY:
            missing.append('SUPABASE_KEY')
        
        return missing

