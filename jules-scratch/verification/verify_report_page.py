from playwright.sync_api import sync_playwright, Page, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    page = browser.new_page()
    try:
        # Navigate directly to the new report page with a fake ID.
        report_url = "http://localhost:3001/report/fake-survey-id"
        print(f"Navigating to report page: {report_url}")
        page.goto(report_url)
        print("Navigation to report page successful.")

        # The page should render a custom "Survey Not Found" message.
        print("Looking for 'Survey Not Found' indicator...")
        expect(page.get_by_text("Survey Not Found")).to_be_visible()
        print("Successfully loaded the custom 'Not Found' page.")

        screenshot_path = "jules-scratch/verification/verification.png"
        print(f"Taking screenshot at {screenshot_path}...")
        page.screenshot(path=screenshot_path)
        print("Screenshot taken.")

    except Exception as e:
        print(f"An error occurred: {e}")
        error_path = "jules-scratch/verification/error.png"
        page.screenshot(path=error_path)
        print(f"Error screenshot saved to {error_path}")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)