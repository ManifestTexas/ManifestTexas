# mk_guide_pdf.py OUT.pdf   prints /guide?all (every path, open) to a Letter PDF, black on white. BASE= the server
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, '/home/claude/manifesttexas/tools/live'); from net import outside
B = os.environ.get('BASE', 'http://127.0.0.1:8846')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); c = await b.new_context(viewport={'width': 1000, 'height': 1200}, service_workers='block'); await c.route(lambda u: u.startswith('https://'), outside); g = await c.new_page()
        await g.goto(B + '/guide?all'); await asyncio.sleep(1.2); await g.emulate_media(media='print')
        await g.pdf(path=sys.argv[1], format='Letter', margin={'top': '15mm', 'bottom': '15mm', 'left': '16mm', 'right': '16mm'}, print_background=False, display_header_footer=True, header_template='<span></span>', footer_template="<div style='width:100%;padding:0 16mm;font:8px Helvetica,Arial,sans-serif;color:#777;display:flex;justify-content:space-between'><span>Manifest Live streaming guide, manifesttexaslive.com/guide</span><span class='pageNumber'></span></div>"); await b.close()
asyncio.run(main())
