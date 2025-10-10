from playwright.sync_api import sync_playwright, Page, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Navigate to the survey builder
        page.goto("http://localhost:3000/surveys/create")

        # Add a new question
        page.get_by_role("button", name="Add Question").click()

        # Open the question type dropdown
        # We target the last dropdown, as it belongs to the newly added question.
        question_type_trigger = page.locator(".space-y-4 .md\\:grid-cols-2 .space-y-2").last.get_by_role("combobox")
        question_type_trigger.click()

        # Verify that the "Audio Recording" option is visible
        audio_option = page.get_by_role("option", name="Audio Recording")
        expect(audio_option).to_be_visible()

        # Take a screenshot
        page.screenshot(path="jules-scratch/verification/verification.png")

    except Exception as e:
        print(f"An error occurred: {e}")
        page.screenshot(path="jules-scratch/verification/error.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)