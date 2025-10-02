from playwright.sync_api import sync_playwright

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Navigate to the login page
        page.goto("http://localhost:3001/auth/login")
        page.wait_for_load_state("networkidle")

        # Fill in the login form with the correct locators
        page.get_by_label("Username or Email").fill("admin@test.com")
        page.get_by_label("Password").fill("password")
        page.get_by_role("button", name="Sign In").click()
        page.wait_for_load_state("networkidle")

        # Navigate to the analytics page
        page.goto("http://localhost:3001/analytics")
        page.wait_for_load_state("networkidle")

        # Take a screenshot of the analytics page
        page.screenshot(path="jules-scratch/verification/analytics-page.png")

        print("Screenshot saved to jules-scratch/verification/analytics-page.png")

    except Exception as e:
        print(f"An error occurred: {e}")
        page.screenshot(path="jules-scratch/verification/error.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)