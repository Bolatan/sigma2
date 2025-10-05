from playwright.sync_api import sync_playwright, Page, expect, TimeoutError

def run(playwright):
    browser = playwright.chromium.launch()
    page = browser.new_page()

    try:
        # 1. Arrange: Go to the homepage.
        page.goto("http://localhost:3000")

        # 2. Assert: Check that the "Role-Based Access" section is gone.
        role_based_access_heading = page.get_by_role("heading", name="Role-Based Access")
        expect(role_based_access_heading).to_have_count(0)

        # 3. Screenshot: Capture the updated homepage.
        page.screenshot(path="jules-scratch/verification/homepage.png")

        # 4. Act: Navigate to the old client route.
        response = page.goto("http://localhost:3000/client")

        # 5. Assert: Check for a 404 response.
        assert response is not None
        assert response.status == 404

        # 6. Screenshot: Capture the 404 page.
        page.screenshot(path="jules-scratch/verification/client_route_404.png")

    except TimeoutError as e:
        print(f"Timeout Error: {e}")
        page.screenshot(path="jules-scratch/verification/error.png")
    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)