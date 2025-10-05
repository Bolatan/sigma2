from playwright.sync_api import sync_playwright, Page, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    page = browser.new_page()

    # 1. Arrange: Go to the analytics page.
    page.goto("http://localhost:3000/analytics", wait_until="networkidle")

    # 2. Assert: Wait for the heading to be visible.
    heading = page.get_by_role("heading", name="Analytics")
    expect(heading).to_be_visible(timeout=15000)

    # 3. Assert: Wait for the "Survey Comparison" card to be visible.
    survey_comparison_card = page.get_by_text("Survey Comparison")
    expect(survey_comparison_card).to_be_visible(timeout=15000)

    # 4. Screenshot: Capture the final result for visual verification.
    page.screenshot(path="jules-scratch/verification/verification.png")

    browser.close()

with sync_playwright() as playwright:
    run(playwright)