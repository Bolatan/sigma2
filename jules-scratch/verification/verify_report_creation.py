from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Navigate to the login page
        page.goto("http://localhost:3000/auth/login")

        # Log in as admin
        page.get_by_label("Username or Email").fill("admin@example.com")
        page.get_by_label("Password").fill("password")
        page.get_by_role("button", name="Sign In").click()

        # Wait for navigation to the admin dashboard
        expect(page).to_have_url("http://localhost:3000/admin", timeout=60000) # Increased timeout

        # Navigate to the reports page
        page.goto("http://localhost:3000/admin/reports")
        expect(page).to_have_url("http://localhost:3000/admin/reports")

        # Click the "Create Report" button
        page.get_by_role("button", name="Create Report").click()

        # Wait for the dialog to appear
        dialog = page.get_by_role("dialog")
        expect(dialog).to_be_visible()
        expect(dialog.get_by_role("heading", name="Create a New Report")).to_be_visible()

        # Fill out the form
        dialog.get_by_label("Study Overview").fill("Test Study Overview")
        dialog.get_by_label("Respondent Profile").fill("Test Respondent Profile")
        dialog.get_by_label("Executive Summary").fill("Test Executive Summary")

        # Take a screenshot
        page.screenshot(path="jules-scratch/verification/verification.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)