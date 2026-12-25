# weight.py PATH...  what a phone downloads on the first visit (no cache), before scrolling, and when the main picture shows
import asyncio, sys, os
from playwright.async_api import async_playwright
B = os.environ.get('BASE', 'http://127.0.0.1:8840')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--mute-audio'])
        for P in sys.argv[1:]:
            c = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers='block'); g = await c.new_page()
            await c.add_init_script("window.__l=0;window.__c=0;new PerformanceObserver(l=>{for(const e of l.getEntries())__l=[Math.round(e.startTime),e.element?e.element.tagName+'.'+e.element.className:'',Math.round(e.size)]}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)__c+=e.value}).observe({type:'layout-shift',buffered:true})")
            s = await c.new_cdp_session(g); await s.send('Network.enable'); R = {}
            s.on('Network.responseReceived', lambda e: R.setdefault(e['requestId'], [e['response']['url'], e['type'], 0])); s.on('Network.loadingFinished', lambda e: R.get(e['requestId'], [0, 0, 0]).__setitem__(2, e['encodedDataLength']))
            await g.goto(B + P); await asyncio.sleep(5); T = {}
            for u, t, n in R.values(): T.setdefault(t, [0, 0]); T[t][0] += 1; T[t][1] += n
            print(P, 'total', round(sum(v[1] for v in T.values()) / 1024), 'KB', {k: (v[0], round(v[1] / 1024)) for k, v in sorted(T.items(), key=lambda x: -x[1][1])}, 'LCP', await g.evaluate('__l'), 'CLS', round(await g.evaluate('__c'), 3)); 
            if os.environ.get('LIST'): [print('   ', round(n / 1024, 1), t, u[:110]) for u, t, n in sorted(R.values(), key=lambda x: -x[2])[:int(os.environ['LIST'])]]
            await c.close()
        await b.close()
asyncio.run(main())
