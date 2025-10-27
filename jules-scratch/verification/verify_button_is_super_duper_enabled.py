from playwright.sync_api import sync_playwright

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    # Log in
    page.goto("http://localhost:3000/auth/login", timeout=120000)
    page.wait_for_load_state("networkidle", timeout=120000)
    page.get_by_label("Username or Email").fill("client@marketingsurvey.com")
    page.get_by_label("Password").fill("Ogbogbo123$")
    page.get_by_role("button", name="Login").click()
    page.wait_for_url("http://localhost:3000/client/dashboard", timeout=120000)

    # Navigate to the first survey's results
    page.get_by_role("link", name="View").first.click()
    page.wait_for_url(lambda url: "/results" in url, timeout=120000)


    # Take a screenshot of the page with the enabled button
    page.screenshot(path="jules-scratch/verification/verification.png")

    browser.close()

with sync_playwright() as playwright:
    run(playwright)
