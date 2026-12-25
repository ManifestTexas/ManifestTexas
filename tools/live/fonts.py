# The site's letters, made from Urbanist (Corey Hu, SIL Open Font License 1.1):
#   manifest-sans.woff2     everything you read and press: weights 500 to 800 (thinner asks get 500, so it stays clear on black), a touch larger
#   manifest-display.woff2  titles, names, prices: one weight, drawn smaller in its box so it takes the room the old narrow serif had
import sys, base64, re
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
SRC='/tmp/ftx/urbanist/package/files/urbanist-latin-wght-normal.woff2'; OUT='/home/claude/manifesttexas/livesite/fonts/'
def make(limits, scale, name, fam, uni=None):
    f=TTFont(SRC); f=instancer.instantiateVariableFont(f, limits); up=f['head'].unitsPerEm
    if uni:
        o=subset.Options(); o.flavor='woff2'; o.layout_features=['*']; s=subset.Subsetter(o); s.populate(unicodes=uni); s.subset(f)
    f['head'].unitsPerEm=round(up/scale)
    for r in f['name'].names:
        if r.nameID in (1,4,6,16): f['name'].setName(fam.replace(' ','') if r.nameID==6 else fam, r.nameID, r.platformID, r.platEncID, r.langID)
    f.flavor='woff2'; f.save(name); return name
if __name__=='__main__':
    make({'wght':(500,500,800)}, 1.03, OUT+'manifest-sans.woff2', 'Manifest Sans')
    make({'wght':600}, .86, OUT+'manifest-display.woff2', 'Manifest Display')
    b=list(range(32,127))+[0x2019,0x2026,0xa0]; make({'wght':600}, .86, '/tmp/ftx/od.woff2','Manifest Display',b); make({'wght':500}, 1.03, '/tmp/ftx/os.woff2','Manifest Sans',b)
