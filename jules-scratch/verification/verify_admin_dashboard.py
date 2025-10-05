import asyncio
from playwright.async_api import async_playwright, expect

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()

        # Registration
        await page.goto("http://localhost:3005/auth/register")
        await page.wait_for_load_state("networkidle")
        await expect(page.get_by_role("heading", name="Create Account")).to_be_visible()
        await page.get_by_label("Full Name").fill("Admin User")
        await page.get_by_label("Username").fill("adminuser")

        # Use get_by_role to find the combobox for the role selection
        await page.get_by_role("combobox").click()
        await page.get_by_role("option", name="Admin").click()

        await page.get_by_label("Email").fill("admin@example.com")
        await page.get_by_label("Password").fill("password123")
        await page.get_by_label("Confirm Password").fill("password123")
        await page.get_by_role("button", name="Create Account").click()

        # Wait for navigation to the login page, indicated by the success message.
        await expect(page.get_by_text("Registration successful.")).to_be_visible(timeout=10000)

        # Login
        await page.goto("http://localhost:3005/auth/login")
        await expect(page.get_by_text("Sign in to access your marketing insights dashboard")).to_be_visible()
        await page.get_by_label("Username or Email").fill("admin@example.com")
        await page.get_by_label("Password").fill("password123")
        await page.get_by_role("button", name="Sign In").click()

        # Wait for navigation to the admin dashboard
        await expect(page).to_have_url("http://localhost:3005/admin", timeout=10000)
        await expect(page.get_by_text("Admin Dashboard")).to_be_visible()

        # Click the "Clients" tab and verify the component
        await page.get_by_role("tab", name="Clients").click()
        await expect(page.get_by_text("Company Management")).to_be_visible()

        # Take a screenshot
        await page.screenshot(path="jules-scratch/verification/verification.png")

        await browser.close()

asyncio.run(main())