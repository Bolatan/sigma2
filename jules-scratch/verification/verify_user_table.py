from playwright.sync_api import sync_playwright, expect

def run_verification():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        try:
            # Navigate to the login page
            page.goto("http://localhost:3000/auth/login")

            # Fill in the login form
            page.get_by_label("Email").fill("admin@marketingsurvey.com")
            page.get_by_label("Password").fill("Ogbogbo123$")
            page.get_by_role("button", name="Login").click()

            # Wait for navigation to the admin page and then to the user management page
            page.wait_for_url("http://localhost:3000/")

            # The user is redirected to `/`, so we need to navigate to the admin page
            page.goto("http://localhost:3000/admin")
            page.wait_for_url("http://localhost:3000/admin")

            # Expect the user table to be loaded
            user_table = page.locator("table")
            expect(user_table).to_be_visible()

            # Expect to see the text "User Management"
            expect(page.get_by_text("User Management")).to_be_visible()

            # Take a screenshot of the user management page
            page.screenshot(path="jules-scratch/verification/verification.png")

            print("Verification successful, screenshot saved.")

        except Exception as e:
            print(f"An error occurred during verification: {e}")
            page.screenshot(path="jules-scratch/verification/error.png")

        finally:
            browser.close()

if __name__ == "__main__":
    run_verification()