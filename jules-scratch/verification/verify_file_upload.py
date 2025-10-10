import re
from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # 1. Navigate to Survey Creation
        page.goto("http://localhost:3000/surveys/create")
        expect(page).to_have_url(re.compile(r"/surveys/create$"))

        # 3. Create a Survey
        page.locator("#title").fill("Test File Upload Survey")
        page.get_by_role("button", name="Add Question").click()

        # Change question type to Picture Upload
        page.locator('div[role="combobox"]').last.click()
        page.get_by_role("option", name="Picture Upload").click()

        page.get_by_role("button", name="Publish").click()

        # 4. Get Survey ID and navigate
        expect(page).to_have_url(re.compile(r"/surveys/.*/edit"))
        survey_id = page.url.split("/")[-2]

        # 5. Navigate to Survey Taker
        page.goto(f"http://localhost:3000/survey/{survey_id}")

        # 6. Verify File Input
        expect(page.locator('input[type="file"]')).to_be_visible()

        # 7. Take a Screenshot
        page.screenshot(path="jules-scratch/verification/verification.png")

    finally:
        context.close()
        browser.close()

with sync_playwright() as playwright:
    run(playwright)