from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Navigate to the admin dashboard
        page.goto("http://localhost:3000/admin")

        # Wait for the survey list to be visible
        expect(page.locator("text=All Surveys")).to_be_visible()

        # Find the first survey card and click the dropdown menu
        first_survey = page.locator(".card").first
        dropdown_trigger = first_survey.locator("button[aria-haspopup='menu']")
        dropdown_trigger.click()

        # Verify that the "Download Report" button is not present
        download_button = page.locator("text=Download Report")
        expect(download_button).not_to_be_visible()

        # Take a screenshot of the open dropdown
        page.screenshot(path="jules-scratch/verification/verification.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)