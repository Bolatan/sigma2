import re
from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    # Log in as an agent
    page.goto("http://localhost:3000/auth/login")
    page.get_by_label("Username or Email").fill("agent@marketingsurvey.com")
    page.get_by_label("Password").fill("Ogbogbo123$")
    page.get_by_role("button", name="Sign In").click()

    # Wait for the agent dashboard to load
    expect(page).to_have_url(re.compile(".*agent"))

    # Check that the main heading is visible, indicating the page loaded successfully
    expect(page.get_by_role("heading", name="Agent Dashboard")).to_be_visible()

    # Take a screenshot
    page.screenshot(path="jules-scratch/verification/verification.png")

    browser.close()

with sync_playwright() as playwright:
    run(playwright)