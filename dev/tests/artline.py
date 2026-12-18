import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
CASES = [
  # display, list, expected text, expected link count
  ('Burial & Four Tet', ['Burial','Four Tet'], 'Burial & Four Tet', 2),
  ('Burial feat. Four Tet', ['Burial','Four Tet'], 'Burial feat. Four Tet', 2),
  ('Various Artists', ['Burial','Four Tet'], 'Burial, Four Tet', 2),
  ('Various Artists', ['Burial'], 'Burial', 1),
  ('Various Artists', ['Burial','Four Tet','Jamie xx','Floating Points'], 'Burial, Four Tet, Jamie xx, Floating Points', 4),
  ('Solo', [], 'Solo', 1),
  ('Kwartz', ['Kwartz','Monrella'], 'Kwartz, Monrella', 2),
  ('Kwartz feat. Burial', ['Kwartz','Burial','Monrella'], 'Kwartz feat. Burial, Monrella', 3),
  ('Kwartz feat Oscar', ['Kwartz','Oscar','Paul'], 'Kwartz feat Oscar, Paul', 3),
  ('Kwartz feat Oscar', ['Oscar','Paul','Kwartz'], 'Kwartz feat Oscar, Paul', 3),
  ('Oscar Mulero & Oscar', ['Oscar','Oscar Mulero'], 'Oscar Mulero & Oscar', 2),
]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page()
        await pg.goto(APP_URL); await pg.wait_for_timeout(800)
        ok = True
        for d, names, want, n in CASES:
            r = await pg.evaluate("""([d,names])=>{const l=names.map(x=>({id:'id'+x,name:x}));const el=document.createElement('div');el.innerHTML=UI.artistLinks(d,l,'fb');
              return [UI.artistText(d,l), el.textContent, el.querySelectorAll('button').length]}""", [d, names])
            good = r[0] == want and r[1] == want and r[2] == n
            ok = ok and good
            print(('ok  ' if good else 'BAD ') + repr(d), names, '->', r)
        print('OK' if ok else 'FAIL'); await b.close()
asyncio.run(main())
