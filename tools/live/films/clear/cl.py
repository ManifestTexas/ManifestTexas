import sys; sys.path.insert(0,'/home/claude/evo/films')
from live import *
W=set(sys.argv[1:]); on=lambda k: not W or k in W
SD=json.load(open('/home/claude/evo/beta/films/copy/seed.json')); LU=SD['lumen'][0] if isinstance(SD['lumen'],list) else SD['lumen']['tok']; N=night('films')
CK="(re, sel) => { const e=[...document.querySelectorAll(sel||'button,a')].filter(e=>e.offsetParent&&new RegExp(re).test((e.getAttribute('aria-label')||'')+' '+e.textContent.trim())); return e }"
async def main():
    async with async_playwright() as p:
        b=await launch(p,'chrome')
        H=await api(p,'/__run',['HGETALL','mtl:shows']); H=H.get('result',H) if isinstance(H,dict) else H
        for i in range(1,len(H),2): x=json.loads(H[i]); x['poster']=''; await api(p,'/__run',['HSET','mtl:shows',x['id'],json.dumps(x)])
        if on('live'):
            g=await live(p,b,'gl',dj=LU); await g.goto(B+'/studio'); await g.wait_for_selector('[data-x=quick]'); await asyncio.sleep(2); await g.evaluate("document.querySelector('[data-x=quick]').click()"); await g.wait_for_selector('.cractions button.primary',timeout=30000); await asyncio.sleep(3)
            await g.evaluate("[...document.querySelectorAll('.cractions button')].find(e=>/Go live/.test(e.textContent)).id='goA'; new MutationObserver(()=>{const e=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&e.textContent.trim()==='Go live').pop(); if(e&&!e.id&&!document.querySelector('#goB')) e.id='goB'}).observe(document.body,{subtree:true,childList:true})")
            await rec(g,'k_live',5.4,[(1.3,'tap','#goA'),(3.1,'tap','#goB')]); await show_('k_live'); sid=g.url.split('/')[-1]; json.dump(sid,open('/tmp/sid.json','w')); print('show',sid)
        if on('fan'):
            sid=json.load(open('/tmp/sid.json')); r=await api(p,'/__run',['HGET','mtl:shows',sid]); r=r.get('result',r) if isinstance(r,dict) else r; s=json.loads(r); slug=s['slug']; F=[]
            for n in ('Ruth','Andre','Mei','Gus','Inez','Cole'): q=await api(p,'/api/public',{'a':'rsvp','slug':slug,'email':n.lower()+'.film@example.com','name':n}); F.append(q.get('pass')); 
            print(slug,s['status'],[bool(x) for x in F]); a=await live(p,b,'fan',passes={slug:{'pass':F[0],'tier':'ga','name':'Ruth'}}); await a.goto(B+'/watch/'+slug); await a.wait_for_selector('.watch',timeout=30000); await asyncio.sleep(4)
            say=lambda i,t:(lambda: api(p,'/api/live',{'a':'send','slug':slug,'pass':F[i],'text':t}))
            [await api(p,'/api/live',{'a':'rules','slug':slug,'pass':x}) for x in F]; print(await say(1,'Sounds great from here')()); await asyncio.sleep(3); await grab(a,'x_fan0')
            await rec(a,'k_fan',3.7,[(.5,'do',say(2,'Turn it up')),(1.4,'do',say(3,'Hello from Houston')),(2.3,'do',say(4,'First time watching. Love it'))]); await show_('k_fan')
        PEO=people('films'); me=PEO[sorted(PEO)[0]] if isinstance(PEO,dict) else PEO[0]
        if on('dial'):
            g=await live(p,b,'ch'); await g.goto(B+'/channels'); await asyncio.sleep(4); NX=lambda re: f"[...document.querySelectorAll('button')].filter(e=>/{re}/i.test(e.getAttribute('aria-label')||'')).pop()?.click()"
            for i in range(2): await g.evaluate(NX('previous')); await asyncio.sleep(1.5)
            await rec(g,'k_dial',3.6,[(.7,'js',NX('next channel')),(1.6,'js',NX('next channel'))]); await show_('k_dial')
        if on('page'):
            g=await live(p,b,'cp'); await g.goto(B+'/artist/paloma-reyes'); await asyncio.sleep(3); await g.evaluate("[...document.querySelectorAll('button')].find(e=>e.offsetParent&&/^Follow/.test(e.textContent.trim())).click()"); await asyncio.sleep(1.5); I=g.locator('dialog input:visible, [role=dialog] input:visible, .sheet input:visible'); await I.nth(0).fill('Ruth'); await I.nth(1).fill('ruth.film2@example.com'); await g.evaluate("[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&/^Follow$/.test(e.textContent.trim())).pop().click()"); await asyncio.sleep(3); await g.goto(B+'/artist/dj-lumen'); await asyncio.sleep(4); print(await g.evaluate("[...document.querySelectorAll('button')].filter(e=>e.offsetParent).map(e=>(e.getAttribute('aria-label')||e.textContent).trim().slice(0,20))"))
            await g.evaluate("[...document.querySelectorAll('button')].find(e=>e.offsetParent&&/^Follow/.test(e.textContent.trim())).id='foA'"); await rec(g,'k_page',3.6,[(.7,'tap','#foA')]); await show_('k_page')
        if on('num'): g=await live(p,b,'nu'); await g.goto(B+'/demo/numbers'); await asyncio.sleep(3); await g.evaluate("window.scrollTo(0,205)"); await asyncio.sleep(.5); await rec(g,'k_num',.4); await show_('k_num')
        if on('social'):
            LK="[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&(e.getAttribute('aria-label')||'').trim()==='Like')"
            g=await live(p,b,'so'); await g.goto(B+'/friends'); await asyncio.sleep(6); await g.evaluate(LK+"[0].id='lkA'"); await rec(g,'k_feed',3.8,[(.5,'scroll',400,1.7),(2.7,'tap','#lkA')]); await show_('k_feed')
            await g.evaluate('__sc.scrollTop = 0'); await asyncio.sleep(.5); await g.evaluate("document.querySelector('[data-a=stories][data-id=marcus]').click()"); await asyncio.sleep(.5); print(await g.evaluate("[...document.querySelectorAll('[data-s=join],[data-s=heart]')].map(e=>{const r=e.getBoundingClientRect();return [e.textContent.trim(),Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]})")); await rec(g,'k_story',2.6); await show_('k_story')
        if on('tonight'):
            g=await live(p,b,'to'); await g.goto(B+'/friends'); await asyncio.sleep(5); await g.evaluate("[...document.querySelectorAll('button, a')].find(e => e.offsetParent && e.textContent.trim() === 'Tonight').click()"); await asyncio.sleep(2.5); await grab(g,'s_tonight')
            await g.evaluate("[...document.querySelectorAll('button, a')].find(e => e.offsetParent && e.textContent.trim() === 'Friends').click()"); await asyncio.sleep(1.5); await g.evaluate("[...document.querySelectorAll('button, a')].find(e => e.offsetParent && /Post one/.test(e.textContent)).click()"); await asyncio.sleep(2.5); await grab(g,'s_make')
        if on('judge') or on('vote'):
            K=lambda i:N['judges'][i]['link'].split('k=')[1]; L=lambda **d: api(p,'/api/lesson',{'id':N['id'],**d},N['admin']); print(await L(a='play',flip=N['entries']['Static Bloom'],cd=0) and 'on')
            if on('judge'): j=await live(p,b,'ju'); await j.goto(N['judges'][0]['link']); await j.wait_for_selector('#jNow h2',timeout=30000); await asyncio.sleep(3); await rec(j,'k_judge',5.4,[(2.4,'tap','#jNow [data-v="9"]')]); await show_('k_judge')
            if on('vote'):
                f=N['fans'][0]; a=await live(p,b,'vo',passes={N['slug']:{'pass':f['pass'],'tier':'ga','name':f['n']}}); await a.goto(N['pages']['watch']); await a.wait_for_selector('.watch .tabs button[data-tab=lesson]',timeout=30000); await asyncio.sleep(3); await a.click('.watch .tabs button[data-tab=lesson]'); await asyncio.sleep(2); print(await a.evaluate("[...document.querySelectorAll('.watch button')].filter(e=>e.offsetParent).map(e=>e.textContent.trim().slice(0,22)+'|'+JSON.stringify(e.dataset))"))
                await rec(a,'k_vote',3.8,[(1.5,'tap',"T:.watch button:visible:has-text('Vote')")]); await show_('k_vote')
        print(ERR[:5]); await b.close()
asyncio.run(main())
