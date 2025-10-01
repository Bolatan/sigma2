import time
from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    # Increase the default timeout
    page.set_default_timeout(60000)

    # Generate unique user credentials
    unique_id = str(int(time.time()))
    email = f"testuser{unique_id}@example.com"
    username = f"testuser{unique_id}"
    password = "password123"
    team_name = f"Test Team {unique_id}"

    try:
        # Registration
        page.goto("http://localhost:3000/auth/register")
        page.fill('input[id="fullName"]', "Test User")
        page.fill('input[id="username"]', username)
        page.locator('button[role="combobox"]').click()
        page.locator('div[role="option"]:has-text("Admin")').click()
        page.fill('input[id="email"]', email)
        page.fill('input[id="password"]', password)
        page.fill('input[id="confirmPassword"]', password)
        page.click('button[type="submit"]')

        # Login
        page.wait_for_url("http://localhost:3000/auth/login**")
        page.fill('input[id="identifier"]', email)
        page.fill('input[id="password"]', password)
        page.click('button[type="submit"]')

        # Navigate to teams page
        page.wait_for_url("http://localhost:3000/admin")
        page.goto("http://localhost:3000/teams")

        # Create a new team
        page.get_by_role("button", name="Create Team").click()
        page.fill('input[id="name"]', team_name)
        page.get_by_role("button", name="Create Team").nth(1).click()

        # Verify the new team is visible
        expect(page.locator(f"text={team_name}")).to_be_visible()

        # Take a screenshot
        page.screenshot(path="jules-scratch/verification/verification.png")

    finally:
        context.close()
        browser.close()

with sync_playwright() as playwright:
    run(playwright)