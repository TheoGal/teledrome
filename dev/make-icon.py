# Renders the app icons (square, the TV rounds them itself): python3 make-icon.py "#1e2a4f"
# With several colors it saves a comparison sheet to /tmp/icon-options.png instead.
import asyncio, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw, ImageFont
import os
APP_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
# The Teledrome mark (thin ring, two short square-ended arcs, white center), read from the app's own icon map
# (app/js/icons.js "teledrome", also the sidebar logo). It fills the whole tile, like the logo fills its square.
import re, json
_icons = open(os.path.join(APP_DIR, 'js', 'icons.js'), encoding='utf-8').read()
_inner = json.loads(re.search(r'"teledrome":("(?:[^"\\]|\\.)*")', _icons).group(1))
svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
       'style="width:100%;height:100%;display:block">' + _inner + '</svg>')
# HEARTH=256 python3 make-icon.py "#1e2a4f": only a 256px copy for a Hearth custom tile, to /tmp/io.github.theogal.teledrome.png
HEARTH = int(os.environ.get('HEARTH', '0'))
async def render(pg, color, size, path):
    html = f'<html><body style="margin:0"><div id="i" style="width:{size}px;height:{size}px;background:{color};display:grid;place-items:center;color:#fff"><div style="width:{size}px;height:{size}px">{svg}</div></div></body></html>'
    await pg.set_content(html)
    await pg.locator('#i').screenshot(path=path)
async def main():
    colors = sys.argv[1:]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page()
        if HEARTH:
            await render(pg, colors[0], HEARTH, '/tmp/io.github.theogal.teledrome.png')
        elif len(colors) == 1:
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
