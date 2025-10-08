import os
import time
from playwright.sync_api import sync_playwright, expect
from supabase import create_client, Client

# --- Supabase Test User Setup ---
# To make this script runnable, we'll create a temporary admin user
# and then delete them after the test. This requires service role credentials.
# In a real CI/CD environment, these would be set as environment variables.
# For local testing, we'll have to assume they might be in a .env file
# or we can create them.

# Let's create a .env.local file with placeholder credentials for the script to run
# We know from past experience that these are the required variables.
env_content = """\
NEXT_PUBLIC_SUPABASE_URL="http://127.0.0.1:54321"
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0"
SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.MdtJ_x9IsKv_T_i4TDPiL1rFSD_V2wO31K_W2pG0_g4"
"""
with open(".env.local", "w") as f:
    f.write(env_content)

SUPABASE_URL = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321")
SERVICE_ROLE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.MdtJ_x9IsKv_T_i4TDPiL1rFSD_V2wO31K_W2pG0_g4")
supabase: Client = create_client(SUPABASE_URL, SERVICE_ROLE_KEY)

# Generate a unique user email for the test run
unique_id = int(time.time())
TEST_EMAIL = f"admin_test_user_{unique_id}@example.com"
TEST_PASSWORD = "password123"
TEST_USERNAME = f"admin_test_{unique_id}"


def create_admin_user():
    """Creates a new user with the 'admin' role."""
    try:
        response = supabase.auth.admin.create_user({
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD,
            "email_confirm": True,
            "user_metadata": {
                "role": "admin",
                "username": TEST_USERNAME,
                "full_name": "Test Admin"
            }
        })
        print("Test user created successfully.")
        return response.user
    except Exception as e:
        print(f"Error creating user: {e}")
        # Check if user already exists
        response = supabase.from_("profiles").select("id").eq("email", TEST_EMAIL).execute()
        if response.data:
            print("User already exists, proceeding.")
            return {"id": response.data[0]['id']}
        raise

def delete_admin_user(user_id):
    """Deletes a user by their ID."""
    try:
        supabase.auth.admin.delete_user(user_id)
        print("Test user deleted successfully.")
    except Exception as e:
        print(f"Error deleting user {user_id}: {e}")

def run_verification(playwright):
    """Logs in, navigates to audit logs, and takes a screenshot."""
    user = None
    try:
        # 1. Create a temporary admin user for the test
        user = create_admin_user()
        if not user or not user.id:
            raise Exception("Failed to create user for testing.")

        # 2. Run the Playwright test
        browser = playwright.chromium.launch(headless=True)
        context = browser.new_context()
        page = context.new_page()

        # Navigate to login page
        page.goto("http://127.0.0.1:3000/auth/login")

        # Fill in login form
        page.get_by_label("Username or Email").fill(TEST_EMAIL)
        page.get_by_label("Password").fill(TEST_PASSWORD)
        page.get_by_role("button", name="Sign In").click()

        # Wait for navigation to the admin dashboard and for it to be ready
        expect(page).to_have_url("http://127.0.0.1:3000/admin", timeout=10000)
        expect(page.get_by_role("heading", name="Admin Dashboard")).to_be_visible()

        # Click on the "Audit Logs" tab
        audit_logs_trigger = page.get_by_role("tab", name="Audit Logs")
        expect(audit_logs_trigger).to_be_visible()
        audit_logs_trigger.click()

        # Wait for the audit log content to appear
        expect(page.get_by_role("heading", name="Audit Logs")).to_be_visible()

        # Take a screenshot
        screenshot_path = "jules-scratch/verification/audit-logs-verification.png"
        page.screenshot(path=screenshot_path)
        print(f"Screenshot saved to {screenshot_path}")

        browser.close()

    finally:
        # 3. Clean up the user
        if user and user.id:
            delete_admin_user(user.id)

if __name__ == "__main__":
    with sync_playwright() as p:
        run_verification(p)