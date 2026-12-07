# Renders the app icons (square, the TV rounds them itself): python3 make-icon.py "#1e2a4f"
# With several colors it saves a comparison sheet to /tmp/icon-options.png instead.
import asyncio, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw, ImageFont
import os
APP_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
# Lucide disc-3, taken from the app's own icon map (app/js/icons.js)
import re, json
_icons = open(os.path.join(APP_DIR, 'js', 'icons.js'), encoding='utf-8').read()
_inner = json.loads(re.search(r'"disc-3":("(?:[^"\\]|\\.)*")', _icons).group(1))
svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
       'stroke-linecap="round" stroke-linejoin="round" style="width:100%;height:100%">' + _inner + '</svg>')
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
            # 512px both (LG's docs list 80 / 130, but newer launchers draw tiles bigger and scale small icons up, soft)
            await render(pg, colors[0], 512, APP_DIR + '/icon.png')
            await render(pg, colors[0], 512, APP_DIR + '/largeIcon.png')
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
