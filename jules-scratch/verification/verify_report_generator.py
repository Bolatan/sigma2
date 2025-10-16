import re
from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # 1. Log in as admin
        page.goto("http://localhost:3000/auth/login", timeout=60000)
        page.wait_for_load_state('networkidle')
        page.get_by_label("Username or Email").fill("admin@admin.com")
        page.get_by_label("Password").fill("password")
        page.get_by_role("button", name="Sign In").click()
        page.screenshot(path="jules-scratch/verification/login-attempt-2.png")
        expect(page).to_have_url("http://localhost:3000/admin/dashboard", timeout=10000)

        # 2. Navigate to the report generator
        page.get_by_role("link", name="Analytics").click()
        expect(page).to_have_url("http://localhost:3000/admin/analytics")

        # 3. Select a survey
        page.get_by_role("combobox").click()
        page.get_by_text("Customer Satisfaction Survey").click()

        # 4. Select sections
        page.get_by_label("Executive Summary").check()
        page.get_by_label("Study Overview").check()
        page.get_by_label("Brand Awareness & Perception").check()

        # 5. Wait for the editors to be populated
        # We can wait for the loading indicator to disappear
        expect(page.get_by_text("Loading section data...")).to_be_hidden(timeout=10000)

        # 6. Take a screenshot
        page.screenshot(path="jules-scratch/verification/verification.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)