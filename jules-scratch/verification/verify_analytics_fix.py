from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Navigate to the login page
        page.goto("http://localhost:3000/auth/login")

        # Fill in the login form
        page.get_by_label("Email").fill("admin@example.com")
        page.get_by_label("Password").fill("password")
        page.get_by_role("button", name="Login").click()

        # Wait for navigation to the dashboard after login
        expect(page).to_have_url("http://localhost:3000/")

        # Navigate to the analytics page
        page.goto("http://localhost:3000/analytics")

        # Wait for the main content to load, assuming there's a main landmark
        main_content = page.locator("main")
        expect(main_content).to_be_visible(timeout=30000)

        # Take a screenshot of the analytics page
        page.screenshot(path="jules-scratch/verification/analytics-page.png")

    except Exception as e:
        print(f"An error occurred: {e}")
        page.screenshot(path="jules-scratch/verification/error.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)