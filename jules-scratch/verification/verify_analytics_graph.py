import asyncio
from playwright.async_api import async_playwright, expect

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()

        await page.goto("http://localhost:3000/admin/analytics")

        # Wait for the chart to be visible
        await expect(page.locator(".recharts-responsive-container")).to_be_visible()

        # Take a screenshot of the analytics page
        await page.screenshot(path="jules-scratch/verification/verification.png")

        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())