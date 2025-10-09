from playwright.sync_api import sync_playwright, expect

def run_verification():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        try:
            # Navigate directly to the analytics page
            page.goto("http://localhost:3000/admin/analytics")

            # Wait for the main content to load
            expect(page.get_by_role("heading", name="Analytics")).to_be_visible()

            # Wait for chart to be visible
            expect(page.locator(".recharts-surface")).to_be_visible()

            # Take a screenshot
            page.screenshot(path="jules-scratch/verification/analytics-page.png")

            print("Screenshot taken successfully.")

        except Exception as e:
            print(f"An error occurred: {e}")
            page.screenshot(path="jules-scratch/verification/error.png")

        finally:
            browser.close()

if __name__ == "__main__":
    run_verification()