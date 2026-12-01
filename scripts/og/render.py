# Renders scripts/og/og.html to public/og.png (needs: pip install playwright && playwright install chromium)
import asyncio, pathlib
from playwright.async_api import async_playwright
here = pathlib.Path(__file__).resolve().parent
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await b.new_page(viewport={'width': 1200, 'height': 630})
        await page.goto((here / 'og.html').as_uri())
        await page.wait_for_timeout(600)
        await page.screenshot(path=str(here.parent.parent / 'public' / 'og.png'))
        await b.close()
asyncio.run(main())
