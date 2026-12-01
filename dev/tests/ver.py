import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.auth', JSON.stringify({server:'http://localhost:4533',user:'ted',pass:'pw'}))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        print('logged out:', await pg.evaluate("document.body.classList.contains('logged-out')"), '| msg:', await pg.evaluate("(document.querySelector('#lg-err')||{}).textContent"))
        await b.close()
asyncio.run(main())
