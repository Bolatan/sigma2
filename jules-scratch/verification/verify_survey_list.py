from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Navigate to the login page
        page.goto("http://localhost:3000/login")

        # Fill in the login credentials
        page.get_by_label("Email").fill("admin@marketingsurvey.com")
        page.get_by_label("Password").fill("Ogbogbo123$")

        # Click the login button
        page.get_by_role("button", name="Login").click()

        # Wait for navigation to the dashboard and for survey cards to be visible
        expect(page).to_have_url("http://localhost:3000/")

        # Check that the "No surveys found" text is NOT visible
        no_surveys_text = page.get_by_text("No surveys found")
        expect(no_surveys_text).not_to_be_visible()

        # Check that at least one survey card is visible
        # A good locator would be to find a card by its structure or a common element.
        # Let's assume survey cards have a specific data-testid or class,
        # but for now, we'll look for a common title element.
        # Based on survey-list.tsx, the title is a <div_ with class "text-lg">
        # A more robust selector would be better, but this should work for verification.
        expect(page.locator(".mantine-Card-root, .mantine-Paper-root").first).to_be_visible(timeout=10000)


        # Take a screenshot of the page showing the survey list
        page.screenshot(path="jules-scratch/verification/surveys_visible.png")

        print("Verification successful: Surveys are visible on the dashboard.")

    except Exception as e:
        print(f"An error occurred during verification: {e}")
        page.screenshot(path="jules-scratch/verification/verification_error.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)