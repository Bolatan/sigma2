import re
from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # 1. Navigate directly to Custom Reports page
        page.goto("http://localhost:3000/admin/reports")
        expect(page).to_have_url("http://localhost:3000/admin/reports")
        print("Navigated directly to custom reports page.")

        # 2. Click the 'Create Report' button to open the dialog
        page.get_by_role("button", name="Create Report").click()
        print("Clicked 'Create Report' button.")

        # 3. Select Survey from the dialog
        # Now that the dialog is open, we can find the combobox
        page.get_by_role("combobox").first.click()
        # Click the first survey option in the dropdown
        page.get_by_text("Mock Survey 1").click()
        print("Selected the first available survey.")

        # 4. Select a few sections
        page.get_by_label("Executive Summary").check()
        page.get_by_label("Respondent Profile").check()
        page.get_by_label("Brand Awareness & Perception").check()
        print("Selected report sections.")

        # 5. Generate PPTX Report
        # Click the generate button inside the dialog
        generate_button = page.get_by_role("button", name="Generate Report")
        expect(generate_button).to_be_enabled()

        # Start waiting for the download before clicking
        with page.expect_download() as download_info:
            generate_button.click()
            print("Clicked 'Generate Report' button.")

        download = download_info.value
        print(f"Report download started: {download.suggested_filename}")

        # 6. Verify Success
        print("Report generation initiated successfully, download started.")

        # 7. Take screenshot of the page after generation is triggered
        page.screenshot(path="jules-scratch/verification/verification.png")
        print("Screenshot taken.")

    except Exception as e:
        print(f"An error occurred: {e}")
        page.screenshot(path="jules-scratch/verification/error.png")
        raise
    finally:
        context.close()
        browser.close()

with sync_playwright() as playwright:
    run(playwright)