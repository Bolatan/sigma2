from playwright.sync_api import sync_playwright, expect

def run_verification():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        try:
            # 1. Navigate to the home page.
            page.goto("http://localhost:3000/")

            # 2. Wait for the page to be ready by checking for the body element.
            expect(page.locator("body")).to_be_visible()

            # 3. Take a screenshot for visual confirmation.
            page.screenshot(path="jules-scratch/verification/home_page.png")

            print("Verification successful. Screenshot saved to jules-scratch/verification/home_page.png")

        except Exception as e:
            print(f"An error occurred during verification: {e}")

        finally:
            browser.close()

if __name__ == "__main__":
    run_verification()