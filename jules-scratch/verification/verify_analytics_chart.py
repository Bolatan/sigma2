from playwright.sync_api import sync_playwright, expect

def run_verification():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        # Navigate to the Advanced Analytics page
        page.goto("http://localhost:3008/admin/analytics")
        page.wait_for_url("http://localhost:3008/admin/analytics")

        # Wait for the "Response Trends" chart to be visible
        # expect(page.get_by_text("Response Trends")).to_be_visible()

        # Take a screenshot of the page
        page.screenshot(path="jules-scratch/verification/analytics_page.png")

        browser.close()

if __name__ == "__main__":
    run_verification()