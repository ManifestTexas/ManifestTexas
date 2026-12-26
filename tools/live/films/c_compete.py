from cap import *
import datetime
N = night('lead')
async def main():
    async with async_playwright() as p:
        b = await launch(p, 'chrome'); tok = N['admin']; A = lambda a, **d: api(p, '/api/admin', {'a': a, **d}, tok)
        d0 = datetime.datetime.now() + datetime.timedelta(days=36); dl = (d0 - datetime.timedelta(days=16)).strftime('%Y-%m-%d')
        s = (await A('save', show={'artist': 'Manifest Presents', 'title': 'Winter Clash', 'startsLocal': d0.strftime('%Y-%m-%dT20:00'), 'gaPrice': '0', 'sourceType': 'mux', 'published': True}))['show']; id, slug = s['id'], s['slug']
        await api(p, '/api/lesson', {'a': 'setup', 'id': id, 'on': True, 'kind': 'contest', 'title': 'Winter Clash', 'weight': .5, 'blind': True, 'deadline': dl}, tok); C = lambda a, **d: api(p, '/api/compete', {'a': a, 'id': id, **d}, tok)
        await C('set', on=True, ok=True, live=8, mix=4, note='10-minute sets. The winner opens the next show.', prize='An opening slot')
        g = await phone(p, b, 'sign'); await g.goto(B + '/compete/' + slug); await asyncio.sleep(3); await grab(g, 'c_page'); await tall(g, 'c_page_tall')
        f = await g.query_selector('form'); print('form', await g.evaluate("[...document.querySelectorAll('form input, form button, form select, form textarea')].map(e => [e.name || e.textContent.trim().slice(0, 20), e.type, Math.round(e.getBoundingClientRect().y + scrollY)])"))
        await g.fill('form [name=n]', 'DJ Nova'); await g.fill('form [name=e]', 'djnova.film@example.com'); await g.check('form [name=how][value=mix]', force=True); await g.check('form [name=agree]', force=True); await g.evaluate('document.activeElement.blur()'); await asyncio.sleep(.4); await tall(g, 'c_form')
        await g.click('form button[type=submit]'); await asyncio.sleep(2.5); await grab(g, 'c_sent')
        r = await api(p, '/api/compete', {'a': 'sign', 'slug': slug, 'n': 'Marisol V', 'e': 'marisol.film@example.com', 'how': 'mix', 'city': 'Austin', 'agree': True, 'hp': ''}); wl = (await C('get'))['wl']; r = await C('add', wid=next(w['id'] for w in wl if w['n'] == 'DJ Nova')); link = r['added']['link']
        u = await phone(p, b, 'up'); await u.goto(link); await asyncio.sleep(3); await grab(u, 'c_up'); await tall(u, 'c_up_tall'); await u.fill('input[type=text]', 'Frost Line'); open('/tmp/Frost Line.mp3', 'wb').write(open('/home/claude/evo/mix/mix.mp3', 'rb').read()); await u.set_input_files('input[type=file]', '/tmp/Frost Line.mp3'); await u.check('input[type=checkbox]', force=True); await u.evaluate('document.activeElement.blur()'); await asyncio.sleep(.6); await grab(u, 'c_up2')
        await u.click('button[type=submit], .btn.primary'); await asyncio.sleep(9); await grab(u, 'c_up3')
        F = N['fans']; a = await phone(p, b, 'fan', passes={N['slug']: {'pass': F[0]['pass'], 'tier': 'ga', 'name': F[0]['n']}}); await a.goto(N['pages']['watch']); await a.wait_for_selector('.watch .tabs button[data-tab=lesson]', timeout=30000); L = lambda **d: api(p, '/api/lesson', {'id': N['id'], **d}, tok)
        await L(a='play', flip=N['entries']['Static Bloom'], cd=0); await a.wait_for_selector(f"#ctRow [data-vote='{N['entries']['Static Bloom']}']", timeout=60000); await asyncio.sleep(.6); await grab(a, 'c_vote'); print(await a.evaluate("(() => { const r = document.querySelector('#ctRow [data-vote]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()"))
        await a.click('#ctRow [data-vote]'); await asyncio.sleep(.9); await grab(a, 'c_voted'); 
        for i, x in enumerate(F): await api(p, '/api/lesson', {'a': 'vote', 'slug': N['slug'], 'pass': x['pass'], 'fid': N['entries']['Static Bloom'], 'd': f'nightphone{i}'})
        for i, v in enumerate((9, 8, 9, 10, 9, 9)): await api(p, '/api/lesson', {'a': 'score', 'slug': N['slug'], 'k': N['judges'][i]['link'].split('k=')[1], 'fid': N['entries']['Static Bloom'], 'v': v})
        await L(a='stop'); await L(a='winner', fid=N['entries']['Static Bloom']); await asyncio.sleep(3.6); await grab(a, 'c_win'); await asyncio.sleep(1); await a.click('#ctRow [data-x=tab]'); await asyncio.sleep(1); await grab(a, 'c_how'); print(await a.evaluate("(() => { const r = document.querySelector('#ctRow button').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()"))
        print(ERR[:3]); await b.close()
asyncio.run(main())
