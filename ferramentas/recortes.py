# junta as máscaras: a do objeto em primeiro plano (mais limpa) dentro da pessoa mais ao centro (tira os vizinhos)
import json,base64,io,re,glob,os,sys
import numpy as np
from PIL import Image
from scipy import ndimage as N
ids=json.load(open('ids.json'));L=[l.split() for l in open('n.txt')];n3={l[0]:l[1] for l in L};cara={l[0]:float(l[2]) for l in L}
out={}
for k,i in enumerate(ids):
    n=f'{k:03d}';ims=[]
    p2,p3=f'o2/{n}.png',f'o3/{n}.png'
    if not os.path.exists(p2) and not os.path.exists(p3): print('sem',n);continue
    a=np.asarray(Image.open(p2 if os.path.exists(p2) else p3).convert('L')).astype(float)/255
    if os.path.exists(p2) and os.path.exists(p3) and int(n3.get(n,1))>1:
        b=np.asarray(Image.open(p3).convert('L').resize(a.shape[::-1])).astype(float)/255
        d=N.binary_dilation(b>.35,iterations=max(2,a.shape[1]//40));a=a*N.gaussian_filter(d.astype(float),1.5)
    lb,q=N.label(a>.4)
    if q>1:
        t=N.sum(np.ones_like(a),lb,range(1,q+1));a=a*N.gaussian_filter((N.binary_dilation(lb==1+int(np.argmax(t)),iterations=3)).astype(float),1)
    f=cara.get(n,0)
    if not f: print('sem cara',n);continue
    m=Image.fromarray((a*255).clip(0,255).astype('uint8'));m.thumbnail((200,200),Image.LANCZOS);b=io.BytesIO();m.save(b,'WEBP',quality=60)
    out[i]={'m':'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode(),'h':round(f,3)}
json.dump(out,open('recortes.json','w'));print(len(out),'recortes',sum(len(v['m']) for v in out.values())//len(out),'letras cada')
