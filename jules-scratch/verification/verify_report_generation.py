
import asyncio
from playwright.async_api import async_playwright, expect

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()

        # Go to the admin reports page directly
        await page.goto("http://localhost:3000/admin/reports")

        # Wait for the dialog to appear
        await expect(page.get_by_role("heading", name="Create a New Report")).to_be_visible()

        # Take a screenshot
        await page.screenshot(path="jules-scratch/verification/verification.png")

        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
