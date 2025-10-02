import re
from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Go to login page
        page.goto("http://localhost:3000/auth/login", timeout=60000)

        # Log in as admin
        page.get_by_label("Username or Email").fill("admin@example.com")
        page.get_by_label("Password").fill("password")
        page.get_by_role("button", name="Sign In").click()

        # Wait for navigation to admin dashboard
        expect(page).to_have_url(re.compile(r"/admin$"), timeout=60000)
        expect(page.get_by_role("heading", name="Admin Dashboard")).to_be_visible(timeout=30000)

        # Handle the alert dialog that will pop up
        page.on("dialog", lambda dialog: dialog.accept())

        # Find the first survey and open its action menu
        # Wait for at least one survey card to be visible
        expect(page.locator("div.space-y-4 > div.card").first).to_be_visible(timeout=30000)
        page.locator('button:has(> svg.lucide-more-horizontal)').first.click()

        # Click "Assign to Agent"
        page.get_by_role("menuitem", name="Assign to Agent").click()

        # In the dialog, select the first agent
        dialog_locator = page.get_by_role("dialog", name="Assign Survey to Agent")
        expect(dialog_locator).to_be_visible(timeout=10000)

        # Click the select trigger to open the dropdown
        dialog_locator.get_by_role("combobox").click()

        # Select the first agent. Assuming at least one agent exists.
        first_agent = page.locator('[role="option"]').first
        expect(first_agent).to_be_visible(timeout=10000)
        first_agent.click()

        # Click the assign button
        dialog_locator.get_by_role("button", name="Assign Survey").click()

        # The dialog handler will accept the alert.
        # Wait for the dialog to disappear
        expect(dialog_locator).not_to_be_visible(timeout=20000)

        # Take a screenshot of the admin dashboard showing the surveys
        page.screenshot(path="jules-scratch/verification/verification.png")
        print("Screenshot saved to jules-scratch/verification/verification.png")

    except Exception as e:
        print(f"An error occurred: {e}")
        page.screenshot(path="jules-scratch/verification/error.png")
    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)