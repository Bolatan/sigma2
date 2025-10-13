import re
from playwright.sync_api import sync_playwright, Page, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    # Go to a survey edit page
    page.goto("http://localhost:3000/surveys/40c247d8-960a-475f-bce4-cb8af3935f18/edit")
    page.screenshot(path="jules-scratch/verification/edit_page.png")

    browser.close()

with sync_playwright() as playwright:
    run(playwright)