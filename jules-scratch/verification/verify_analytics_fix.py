from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Bypass login and navigate directly to the analytics page
        page.goto("http://localhost:3000/admin/analytics")

        # Wait for the "Advanced Analytics" heading to be visible
        expect(page.get_by_role("heading", name="Advanced Analytics")).to_be_visible(timeout=30000)

        # Wait for the card to appear
        page.wait_for_selector(".card", timeout=30000)

        # Add a small delay to ensure data has loaded
        page.wait_for_timeout(2000)

        # Take a screenshot of the entire page
        page.screenshot(path="jules-scratch/verification/verification.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)