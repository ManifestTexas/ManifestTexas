import json
S='/home/claude/manifesttexas/tools/live/films/shot/vr_soc_bk_%s/f0000.jpg'
CY=dict(key=[1.05,.95,1.05],fill=[.06,.42,.62],rim=[3.4,.45,2.6],sky=[.20,.16,.30],gnd=[.08,.05,.12])        # magenta from the left, cyan from the right
GO=dict(key=[1.35,1.18,.95],fill=[.42,.30,.16],rim=[3.6,2.3,1.0],sky=[.26,.21,.18],gnd=[.14,.09,.05])        # gold
SU=dict(key=[1.55,1.15,.82],fill=[.55,.22,.30],rim=[4.6,2.3,.9],sky=[.36,.25,.30],gnd=[.18,.10,.06])         # sunset
BL=dict(key=[1.05,1.02,1.12],fill=[.14,.28,.70],rim=[1.2,1.7,3.8],sky=[.17,.20,.32],gnd=[.06,.07,.12])       # blue and white
RD=dict(key=[1.15,.90,.82],fill=[.60,.08,.10],rim=[4.2,.7,.45],sky=[.26,.13,.14],gnd=[.14,.05,.04])          # red
AVA=dict(f=12,st='y2k',x=dict(smile=3,hat=0,specs=0,hoops=2,topC='d9b257')); NIA=dict(f=22,st='nye',x=dict(smile=3,hat=0,specs=0,hoops=2)); TESS=dict(f=10,st='trance',x=dict(smile=3,hat=0,specs=0,glam=0,gem=0)); MAR=dict(f=5,st='house',x=dict(smile=3,hat=0,specs=0)); JAY=dict(f=41,st='country',x=dict(smile=3,specs=0)); LEO=dict(f=39,st='rnb',x=dict(smile=3,hat=0,specs=0))
p=lambda who,pose,x,z,turn,gaze=0,**k: {**who,'pose':pose,'at':[x,z],'turn':turn,'gaze':gaze,'x':{**who['x'],**k}}
P=dict(
 s1=dict(w=1080,h=1920,cam=[.10,1.70,1.34,.01,1.52,0,.80],p=[p(AVA,'selfie',0,0,-.06)],light=BL,bg=S%'crystal',bz=[1.0,.5,.45],blur=15,confetti=26,keepface=[.5,.42,.24]),
 s2=dict(w=1080,h=1920,cam=[0,1.62,2.75,0,1.36,0,.76],p=[p(NIA,'cheerL',-.35,-.04,.12),p(AVA,'lean',0,.12,.02),p(MAR,'Peace',.36,-.08,-.12)],light=GO,bg=S%'club',bz=[1.0,.5,.5],blur=13,confetti=70,keepface=[.5,.46,.34]),
 s3=dict(w=1080,h=1920,cam=[-.10,1.74,1.85,.02,1.60,0,.80],p=[p(MAR,'both',.0,0,.16)],light=CY,bg=S%'cyber',bz=[1.05,.45,.45],blur=11),
 s4=dict(w=1080,h=1920,cam=[.12,1.58,1.60,.0,1.52,0,.72],p=[p(TESS,'lean',0,0,-.18)],light=SU,bg=S%'sun',bz=[1.05,.52,.45],blur=14),
 a1=dict(w=1080,h=1080,cam=[0,1.64,1.75,0,1.50,0,.62],p=[p(AVA,'lean',-.19,.05,.14),p(NIA,'On the hip',.21,-.02,-.14)],light=GO,bg=S%'club',bz=[1.1,.5,.5],blur=17),
 a2=dict(w=1080,h=1080,cam=[0,1.62,2.15,0,1.50,0,.60],p=[p(NIA,'cheerL',-.36,-.04,.12),p(AVA,'laugh',.0,.10,.04),p(MAR,'cheer',.40,-.08,-.12)],light=GO,bg=S%'club',bz=[1.0,.5,.5],blur=13,confetti=90,keepface=[.5,.4,.33]),
 m1=dict(w=1080,h=1350,cam=[.18,1.76,2.05,.02,1.62,0,.64],p=[p(MAR,'both',0,0,-.14)],light=CY,bg=S%'cyber',bz=[1.1,.42,.42],blur=11),
 j1=dict(w=1080,h=1350,cam=[.30,1.58,1.75,0,1.52,0,.58],p=[p(JAY,'lean',0,0,-.10)],light=SU,bg=S%'canyon',bz=[1.05,.5,.42],blur=14),
 b1=dict(w=1080,h=1350,cam=[0,1.62,1.95,0,1.50,0,.60],p=[p(TESS,'cheer',-.23,.05,.10),p(JAY,'lean',.24,-.04,-.12)],light=RD,bg=S%'bass',bz=[1.05,.5,.45],blur=13),
 n1=dict(w=1080,h=1350,cam=[-.22,1.62,1.65,0,1.50,0,.58],p=[p(NIA,'On the hip',0,0,.12)],light=BL,bg=S%'crystal',bz=[1.1,.5,.42],blur=15),
 t2=dict(w=1080,h=1350,cam=[-.12,1.58,2.0,0,1.62,0,.58],p=[p(TESS,'Heart',0,0,.05)],light=SU,bg=S%'sun',bz=[1.1,.5,.45],blur=14),
 l1=dict(w=1080,h=1350,cam=[.28,1.56,1.75,0,1.52,0,.58],p=[p(LEO,'lean',0,0,-.08)],light=BL,bg=S%'skyline',bz=[1.05,.5,.45],blur=13))
for n,w,l,b in (('f_ava',AVA,GO,'club'),('f_nia',NIA,BL,'crystal'),('f_tess',TESS,SU,'sun'),('f_marcus',MAR,CY,'cyber'),('f_jay',JAY,SU,'canyon'),('f_leo',LEO,BL,'skyline')): P[n]=dict(w=480,h=480,cam=[.06,1.64,1.5,0,1.625,0,.36],p=[p(w,0,0,0,.24)],light=l,bg=S%b,bz=[1.6,.5,.45],blur=26)
json.dump(P,open('/home/claude/soc/plan9.json','w'))
