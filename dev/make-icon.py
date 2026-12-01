# Renders the app icons (square, the TV rounds them itself): python3 make-icon.py "#1e2a4f"
# With several colors it saves a comparison sheet to /tmp/icon-options.png instead.
import asyncio, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw, ImageFont
import os
APP_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
# disc-3.svg from the lucide-static npm package
ICON_SVG = os.environ.get('ICON_SVG', 'node_modules/lucide-static/icons/disc-3.svg')
svg = open(ICON_SVG).read().replace('stroke-width="2"','stroke-width="1.8"').replace('<svg','<svg style="width:100%;height:100%"')
async def render(pg, color, size, path):
    html = f'<html><body style="margin:0"><div id="i" style="width:{size}px;height:{size}px;background:{color};display:grid;place-items:center;color:#fff"><div style="width:{int(size*0.62)}px;height:{int(size*0.62)}px">{svg}</div></div></body></html>'
    await pg.set_content(html)
    await pg.locator('#i').screenshot(path=path)
async def main():
    colors = sys.argv[1:]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page()
        if len(colors) == 1:
            await render(pg, colors[0], 80, APP_DIR + '/icon.png')
            await render(pg, colors[0], 130, APP_DIR + '/largeIcon.png')
        else:
            tiles=[]
            for i,c in enumerate(colors):
                await render(pg, c, 260, f'/tmp/ic{i}.png'); tiles.append(Image.open(f'/tmp/ic{i}.png').copy())
            out = Image.new('RGB', (len(tiles)*300+20, 340), '#888888'); d = ImageDraw.Draw(out)
            f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
            for i,t in enumerate(tiles):
                out.paste(t, (20+i*300, 20)); d.text((20+i*300, 292), chr(65+i)+'  '+colors[i], fill='#111', font=f)
            out.save('/tmp/icon-options.png')
        await b.close()
asyncio.run(main())
