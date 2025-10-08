from playwright.sync_api import sync_playwright, expect

def run_verification():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        try:
            # 1. Navigate to the correct page
            page.goto("http://localhost:3000/admin/analytics", wait_until="networkidle")

            # 2. Click the "Automated Reports" tab
            reports_tab = page.get_by_role("tab", name="Automated Reports")
            expect(reports_tab).to_be_visible()
            reports_tab.click()

            # 3. Click the "Schedule Report" button to open the dialog
            schedule_button = page.get_by_role("button", name="Schedule Report")
            expect(schedule_button).to_be_visible()
            schedule_button.click()

            # 4. Wait for the dialog to appear and verify the new field is there
            dialog_title = page.get_by_role("heading", name="Schedule New Report")
            expect(dialog_title).to_be_visible()

            survey_selector_label = page.get_by_label("Surveys *")
            expect(survey_selector_label).to_be_visible()

            # 5. Take a screenshot
            screenshot_path = "jules-scratch/verification/verification.png"
            page.screenshot(path=screenshot_path)
            print(f"Screenshot saved to {screenshot_path}")

        except Exception as e:
            print(f"An error occurred: {e}")
            page.screenshot(path="jules-scratch/verification/error.png")
        finally:
            browser.close()

if __name__ == "__main__":
    run_verification()