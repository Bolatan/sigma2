from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Go to survey builder directly
        page.goto("http://localhost:3001/surveys/new")

        # Add a question
        page.get_by_role("button", name="Add Question").click()

        # Open the question type dropdown
        page.locator('div:nth-child(2) > .space-y-2 > .border').first.click()

        # Check for new question types
        expect(page.get_by_text("Picture Upload")).to_be_visible()
        expect(page.get_by_text("Video Upload")).to_be_visible()

        # Create a new survey to take a screenshot
        page.get_by_label("Survey Title *").fill("Test Survey")
        page.get_by_role("button", name="Publish").click()
        page.wait_for_url("http://localhost:3001/surveys/**/edit")

        # Take a screenshot
        page.screenshot(path="jules-scratch/verification/verification.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)