"""Efectes i murmuri (l'ambient, que ja agradava): sintesi propia, mes Piper i WORLD per al xivarri."""
import numpy as np, pyworld as pw, json, hashlib, subprocess, os, sys, re, zlib, unicodedata, tarfile, urllib.request, tempfile
import soundfile as sf
from scipy.signal import resample_poly, fftconvolve, butter, sosfilt
from math import gcd
try: from piper_tts import PiperVoice, SynthesisConfig
except ImportError: from piper import PiperVoice, SynthesisConfig
try: import certifi; os.environ.setdefault('SSL_CERT_FILE',certifi.where())   # el Python de python.org no porta certificats
except ImportError: pass
SR=24000; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); M=os.path.join(ROOT,'models'); V=M+'/vits-piper-ca_ES-upc_'
URL='https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-ca_ES-upc_'
def tts(n):
    d=V+n
    if not os.path.isdir(d):
        os.makedirs(M,exist_ok=True); p=M+'/'+n+'.tar.bz2'; print('baixant',n); urllib.request.urlretrieve(URL+n+'.tar.bz2',p)
        with tarfile.open(p) as t: t.extractall(M,filter='data')
        os.remove(p)
    f=[x for x in os.listdir(d) if x.endswith('.onnx')][0]; return PiperVoice.load(f'{d}/{f}')
class _Mandra(dict):
    def __missing__(s,k): s[k]=tts(k); return s[k]
    def __iter__(s): return iter(('ona-medium','pau-x_low','ona-x_low'))
E=_Mandra()   # veus Piper, carregades nomes si calen
rng=np.random.default_rng(5)
def llavor(k):
    global rng; rng=np.random.default_rng(zlib.crc32(k.encode()))
def say(v,t,sp=1.,fi=.02):
    c=list(E[v].synthesize(t,SynthesisConfig(length_scale=1/sp,noise_scale=.5,noise_w_scale=.6)))
    x=np.concatenate([q.audio_float_array for q in c]).astype(np.float64); r=c[0].sample_rate; g=gcd(SR,r); x=resample_poly(x,SR//g,r//g)
    i=np.where(abs(x)>.02*abs(x).max())[0][0]; f=np.where(abs(x)>fi*abs(x).max())[0][-1]; x=x[max(0,i-400):f+1200]
    return x/abs(x).max()*.8
def runs(m):
    r=[];s=None
    for i,b in enumerate(list(m)+[False]):
        if b and s is None:s=i
        if not b and s is not None:r.append((s,i));s=None
    return r
def sing(x,base,pat=0,amt=.7,stretch='last',k=1.9,ps=1.,fs=1.):
    """cantarella: aplana el to cap a una nota de recitat, allarga una vocal i cau/puja al final"""
    f0,t=pw.harvest(x,SR,f0_floor=60,f0_ceil=500); f0=pw.stonemask(x,f0,t,SR)
    sp=pw.cheaptrick(x,f0,t,SR); ap=pw.d4c(x,f0,t,SR)
    n=len(f0); e=np.array([np.sqrt(sp[i].sum()) for i in range(n)]); 
    vo=[r for r in runs(f0>0) if r[1]-r[0]>8] or [(0,n)]
    a,b=vo[-1] if stretch=='last' else vo[0]
    # nucli vocalic = pic d'energia dins del tram; per al primer tram, primera meitat
    lo,hi=(a+(b-a)//2,b) if stretch=='last' and b-a>40 else (a,min(b,a+30))
    c=lo+int(np.argmax(e[lo:hi]))
    w=np.ones(n); h=6; w[max(0,c-h):c+h+1]=1+(k-1)*n*.22/(2*h+1)
    pos=np.interp(np.arange(0,w.sum()),np.cumsum(w)-w[0],np.arange(n)); ix=np.clip(np.round(pos).astype(int),0,n-1)
    f=f0[ix]; sp=sp[ix]; ap=ap[ix]; m=len(f); u=np.arange(m)/m; v=f>0
    s=[-.0*u+np.where(u>.72,-4*(u-.72)/.28,0)+np.where(u<.12,-2*(1-u/.12),0),      # nota i caiguda
       np.where(u<.5,0,np.where(u<.75,3,0)),                                       # puja una tercera i torna
       np.where(u<.55,-2,2)+np.where(u>.9,-2*(u-.9)/.1,0)][pat%3]                # crida ascendent
    tgt=base*2**(s/12)*(1+.012*np.sin(2*np.pi*5.3*np.arange(m)*.005)*np.clip((u-.4)*3,0,1))
    med=np.median(f[v]) if v.any() else base
    g=np.where(v,np.exp(amt*np.log(tgt)+(1-amt)*np.log(np.where(v,f,1)/med*base)),0)*ps
    if fs!=1:
        q=np.arange(sp.shape[1])/fs; q=np.clip(q,0,sp.shape[1]-1)
        i0=q.astype(int); i1=np.minimum(i0+1,sp.shape[1]-1); fr=q-i0; sp=sp[:,i0]*(1-fr)+sp[:,i1]*fr; ap=ap[:,i0]*(1-fr)+ap[:,i1]*fr
    y=pw.synthesize(g.copy(),np.ascontiguousarray(sp),np.ascontiguousarray(ap),SR); return y/abs(y).max()*.8
def ir(T,seed,pre=.012):
    r=np.random.default_rng(seed); n=int(T*SR); h=r.standard_normal(n)*np.exp(-6.9*np.arange(n)/n)
    h=sosfilt(butter(2,3200,'low',fs=SR,output='sos'),h); h/=np.sqrt((h**2).sum()); return np.concatenate([np.zeros(int(pre*SR)),h])
IRL=ir(.7,1);IRC=ir(1.1,2,.02)
def rev(x,h,w): 
    y=fftconvolve(x,h)*w; y[:len(x)]+=x; return y
def fin(x,p=.89,drive=1.5,fi=.012):
    x=np.tanh(x/abs(x).max()*drive); n=np.where(abs(x)>fi)[0][-1]+1; x=x[:n].copy(); q=min(n,1200); x[-q:]*=np.linspace(1,0,q); return x/abs(x).max()*p
# Recepta ORIGINAL del lloro, amb el cantat: la fan servir els personatges amb motor "original".
MIC=butter(2,[170,7000],'band',fs=SR,output='sos')
VO={'P':('pau-x_low',185.,.92),'O':('ona-medium',245.,.92)}   # veu, nota de recitat (Hz), velocitat
def lloro_original(v,t,pat=0,stretch='last',k=1.35,amt=.4,fonemes=None,lent=1.):
    m,b,sp=VO[v]; t=re.sub('!$','.',t)
    if fonemes: return fin(rev(sosfilt(MIC,sing(say(m,f'[[ {fonemes} ]]',sp/lent,.003),b,pat,amt,stretch,k)),IRL,.16),fi=.003)     # g dura forcada, i el final sencer
    return fin(rev(sosfilt(MIC,sing(say(m,t,sp),b,pat,amt,stretch,k)),IRL,.16))
def formant(vow,dur,n=16,glide=lambda u:u*0,seed=0):
    """crit de grup sintetic (uuu, eee)"""
    r=np.random.default_rng(seed);N=int(dur*SR);z=np.zeros(N+SR//4);u=np.arange(N)/N
    F={'u':[(330,60),(750,90),(2300,150)],'e':[(530,70),(1850,110),(2500,160)],'i':[(300,60),(2250,110),(3000,170)],'a':[(750,90),(1250,110),(2600,160)]}
    for i in range(n):
        f=(r.uniform(130,210) if i%2 else r.uniform(230,380))*2**(glide(u)/12)*(1+.01*np.sin(2*np.pi*r.uniform(4,6)*u*dur+r.uniform(0,6)))
        ph=np.cumsum(f)/SR; g=(2*(ph%1)-1)+.12*r.standard_normal(N)
        y=np.zeros(N); sc=r.uniform(.92,1.15)
        vs=vow if len(vow)>1 else vow*2; cut=np.clip((u-.18)/.12,0,1)
        for j,vv in enumerate(vs[:2]):
            q=sum(sosfilt(butter(1,[fc*sc-bw,fc*sc+bw],'band',fs=SR,output='sos'),g)*[1,.7,.35][l] for l,(fc,bw) in enumerate(F[vv]))
            y+=q*((1-cut) if j==0 else cut)
        env=np.minimum(1,u/.08)*np.clip((1-u)/r.uniform(.15,.45),0,1); o=int(r.uniform(0,.2)*SR); z[o:o+N]+=y*env*r.uniform(.5,1)
    return fin(rev(z,IRC,.45),.85,1.6)
# --- efectes ---
def tick(r,f,d,n=1):
    N=int(d*SR*6);t=np.arange(N)/SR;return sum(np.sin(2*np.pi*f*q*t+r.uniform(0,6))*np.exp(-t/d*(1+j))*a for j,(q,a) in enumerate([(1,1),(2.7,.5),(5.1,.25)]))+r.standard_normal(N)*np.exp(-t/.0015)*.5
def rain(dur,rate,fr,d,seed,env):
    r=np.random.default_rng(seed);z=np.zeros(int((dur+.3)*SR));t=0
    while t<dur:
        a=env(t/dur)
        if r.uniform()<a:
            y=tick(r,r.uniform(*fr),d*r.uniform(.6,1.4))*r.uniform(.15,1)**1.5; i=int(t*SR); y=y[:len(z)-i]; z[i:i+len(y)]+=y
        t+=r.exponential(1/rate)
    return z
def shake(dur,seed): # fitxes de fusta dins la garrafa de vimet
    p=lambda u:.12+.88*abs(np.sin(np.pi*u*dur*2.6))**2.2
    z=rain(dur,260,(700,2100),.006,seed,p); r=np.random.default_rng(seed)
    n=sosfilt(butter(2,[900,5200],'band',fs=SR,output='sos'),r.standard_normal(len(z)));u=np.arange(len(z))/len(z)
    z+=n*.35*np.array(p(u)); body=sosfilt(butter(2,[180,480],'band',fs=SR,output='sos'),z); return fin(rev(z+body*2,IRL,.2),.8,1.5)
def bang(seed=1,g=1):
    r=np.random.default_rng(seed);t=np.arange(int(.5*SR))/SR
    return np.sin(2*np.pi*(95+60*np.exp(-t/.012))*t)*np.exp(-t/.07)+.5*np.sin(2*np.pi*310*t)*np.exp(-t/.03)+.6*r.standard_normal(len(t))*np.exp(-t/.006)
def claps(dur,ppl,seed):
    r=np.random.default_rng(seed);z=np.zeros(int((dur+.3)*SR))
    for p in range(ppl):
        fc=r.uniform(900,2300);so_=butter(1,[fc*.6,fc*1.5],'band',fs=SR,output='sos');t=r.uniform(0,.4);T=r.uniform(.19,.3);e=r.uniform(.6,1)*dur;g=r.uniform(.3,1)
        while t<e:
            N=int(.03*SR);y=sosfilt(so_,r.standard_normal(N)*np.exp(-np.arange(N)/SR/.006))*g*(1-.6*t/dur);i=int(t*SR);z[i:i+N]+=y;t+=T*r.uniform(.9,1.1)
    return fin(rev(z,IRC,.5),.8,1.4)
def whistle():
    z=np.zeros(int(1.5*SR));r=np.random.default_rng(3)
    for p in range(4):
        q=2**(r.uniform(-2,2)/12);o=r.uniform(0,.12)
        for st,d,f in((0,.32,lambda u:1100+1300*u),(.42,.55,lambda u:1100+1250*np.sin(np.pi*np.minimum(1,u*1.25))**.8-300*u)):
            N=int(d*SR);u=np.arange(N)/N;y=(np.sin(2*np.pi*np.cumsum(f(u)*q)/SR)+.05*r.standard_normal(N))*np.sin(np.pi*u)**.5;i=int((st+o)*SR);z[i:i+N]+=y*r.uniform(.4,1)
    return fin(rev(z,IRC,.4),.6,1.2)
def snaps():
    z=np.zeros(int(1.2*SR));r=np.random.default_rng(4)
    for i in range(4):
        N=int(.05*SR);y=sosfilt(butter(1,[1500,3600],'band',fs=SR,output='sos'),r.standard_normal(N)*np.exp(-np.arange(N)/SR/.007));o=int((.05+i*.22)*SR);z[o:o+N]+=y
    return fin(rev(z,IRL,.3),.6,1.2)
def murmur(dur=24): # xivarri: frases superposades, lluny i filtrades
    fr=["Passa'm les guixes, si us plau","Aquesta partida la guanyo jo","M'en falten dos i no surten","Has vist quina cartilla més dolenta","Vols beure alguna cosa?","Demà dinem a casa de la mare","Escolta, que ja comença","Quants te'n falten? A mi un","L'any passat vaig guanyar jo","Posa la moneda a la taula","No em surt mai el vint-i-cinc","Calla, que no sento el lloro"]
    N=int(dur*SR);z=np.zeros(N)
    src=[say(m,f) for f in fr for m in E]
    v=[sing(x,rng.uniform(110,260),0,.0,'last',1.,1,rng.uniform(.85,1.15)) for x in src]
    for i in range(170):
        y=v[int(rng.integers(len(v)))]*rng.uniform(.15,1)**1.4;o=int(rng.integers(N));idx=(o+np.arange(len(y)))%N;z[idx]+=y
    for i in range(26):
        y=tick(rng,rng.uniform(1500,4200),.012)*rng.uniform(.2,.7);idx=(int(rng.integers(N))+np.arange(len(y)))%N;z[idx]+=y
    z=sosfilt(butter(2,[160,2600],'band',fs=SR,output='sos'),z)
    h=ir(1.4,9); w=np.real(np.fft.ifft(np.fft.fft(z)*np.fft.fft(h,N)))
    z=z*.5+w*.9; z=np.tanh(z/z.std()*.35); return z/abs(z).max()*.8
def feines():
    F={}
    F['cor/iu']=lambda:formant('iu',1.3,14,lambda u:3*np.sin(np.pi*u),1); F['cor/fiufiu']=whistle
    F['fx/buuu']=lambda:formant('u',2.2,22,lambda u:-3*u,2); F['fx/eeeh']=lambda:formant('e',2.4,26,lambda u:4*np.sin(np.pi*np.minimum(1,u*1.3)),3); F['fx/oooh']=lambda:formant('au',1.1,16,lambda u:-5*u,4)
    for i,(k,d) in enumerate((('garrafa-curta',.55),('garrafa',.9),('garrafa-llarga',3.2))): F['fx/'+k]=lambda i=i,d=d:shake(d,20+i)
    F['fx/fitxa']=lambda:fin(rev(np.concatenate([tick(np.random.default_rng(8),900,.012),np.zeros(1500)]),IRL,.2),.5,1.2)
    def cop():
        b=np.zeros(int(1.7*SR))
        for o,g in((0,1),(.24,.5),(.41,.65),(.63,.4),(.8,.5),(1.,.3)): y=bang(int(o*100)+1)*g;i=int(o*SR);b[i:i+len(y)]+=y
        return fin(rev(b,IRC,.3),.95,1.6)
    F['fx/cop-taula']=cop
    F['fx/pluja-guixes']=lambda:fin(rev(rain(2.6,230,(1700,4600),.004,31,lambda u:np.sin(np.pi*min(1,u*1.1+.05)) if u<.86 else .12),IRL,.25),.75,1.4)
    F['fx/aplaudiments']=lambda:claps(4.2,38,6); F['fx/petar-dits']=snaps; F['fx/xivarri-bucle']=murmur
    return F
