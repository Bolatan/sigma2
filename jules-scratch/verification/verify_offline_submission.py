from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Login
        page.goto("http://localhost:3000/auth/login")
        page.get_by_label("Email").fill("admin@marketingsurvey.com")
        page.get_by_label("Password").fill("Ogbogbo123$")
        page.get_by_role("button", name="Log in").click()
        expect(page).to_have_url("http://localhost:3000/admin/dashboard")

        # Navigate to a survey
        page.goto("http://localhost:3000/surveys/a446a8a9-4024-41d3-995d-3d073a4181d1")

        # Answer a question
        page.get_by_label("Your answer").fill("Test answer")
        page.get_by_role("button", name="Next").click()

        # Go offline
        context.set_offline(True)

        # Submit survey
        page.get_by_role("button", name="Submit").click()
        expect(page).to_have_url(
            "http://localhost:3000/surveys/a446a8a9-4024-41d3-995d-3d073a4181d1/thank-you"
        )

        # Go back online
        context.set_offline(False)

        # Wait for the sync message
        expect(page.locator("text=synced successfully")).to_be_visible(timeout=10000)

        page.screenshot(path="jules-scratch/verification/verification.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)