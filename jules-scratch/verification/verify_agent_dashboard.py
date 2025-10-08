import re
from playwright.sync_api import sync_playwright, Page, expect

def verify_agent_dashboard(page: Page):
    """
    This script verifies that an agent user can log in and see the agent dashboard.
    It performs the following steps:
    1. Logs in as an admin user.
    2. Navigates to the user management page and creates a new agent user.
    3. Logs out from the admin account.
    4. Logs in as the newly created agent user.
    5. Verifies that the agent dashboard is displayed correctly.
    6. Takes a screenshot of the agent dashboard.
    """
    # 1. Login as Admin
    page.goto("http://localhost:3000/auth/login")
    page.get_by_placeholder("you@example.com").fill("admin@marketingsurvey.com")
    page.get_by_placeholder("••••••••").fill("Ogbogbo123$")
    page.get_by_role("button", name="Login").click()
    expect(page).to_have_url(re.compile(r"/admin$"))
    print("Logged in as admin.")

    # 2. Navigate to User Management
    page.get_by_role("tab", name="Users").click()
    print("Navigated to User Management.")

    # 3. Create a New Agent User
    page.get_by_role("button", name="Create User").click()

    # Fill in the new user form
    agent_email = "agent.test@example.com"
    agent_password = "SecurePassword123!"
    page.get_by_label("Full Name").fill("Test Agent")
    page.get_by_label("Username").fill("testagent")
    page.get_by_label("Email").fill(agent_email)
    page.get_by_label("Password").fill(agent_password)

    # Select the 'agent' role
    page.get_by_label("Role").click()
    page.get_by_role("option", name="Agent").click()

    page.get_by_role("button", name="Create User").click()
    print(f"Created new agent user: {agent_email}")

    # Wait for the dialog to close
    expect(page.get_by_role("dialog")).not_to_be_visible()

    # 4. Log out as Admin
    page.get_by_role("button", name="Sign Out").click()
    expect(page).to_have_url(re.compile(r"/auth/login$"))
    print("Logged out as admin.")

    # 5. Login as Agent
    page.goto("http://localhost:3000/auth/login")
    page.get_by_placeholder("you@example.com").fill(agent_email)
    page.get_by_placeholder("••••••••").fill(agent_password)
    page.get_by_role("button", name="Login").click()

    # 6. Verify Agent Dashboard and take screenshot
    expect(page.get_by_role("heading", name="Agent Dashboard")).to_be_visible()
    print("Logged in as agent and verified dashboard.")

    page.screenshot(path="jules-scratch/verification/agent_dashboard_verification.png")
    print("Screenshot taken.")

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        try:
            verify_agent_dashboard(page)
        finally:
            browser.close()

if __name__ == "__main__":
    main()