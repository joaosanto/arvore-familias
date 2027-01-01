import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

import CSS from './casas.css';
import {C,Malha,OBJ} from './pecas.js';
const PI=Math.PI,TAU=2*PI,calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;
const RA=[0,6.9,12.2,17,22],H=.86,E=.055,V3=(x,y,z)=>new T.Vector3(x,y,z);
const CREME=C('#f8f3e9'),TINTA='#2a231c';
// uma cor lisa por casa, todas com a mesma pouca saturação
function oklch(L,c,h){h*=PI/180;const a=c*Math.cos(h),b=c*Math.sin(h),l=(L+.3963*a+.2158*b)**3,m=(L-.1056*a-.0639*b)**3,s=(L-.0895*a-1.2915*b)**3;const f=x=>Math.min(1,Math.max(0,x));return new T.Color(f(4.0767*l-3.3077*m+.231*s),f(-1.2684*l+2.6098*m-.3413*s),f(-.0042*l-.7034*m+1.7076*s))}
const cor=c=>oklch([.72,.58,.80,.50,.66][(c*3)%5],.036+(c%3)*.009,25+((c*.618034+.05)%1)*225);
const NC=32,ger=n=>31-Math.clz32(n);
const HTML=`<canvas id="k3c" aria-label="Maquete 3D das casas da família. Use a procura para escolher uma pessoa."></canvas>
<div id="k3nomes" aria-hidden="true"></div>
<div class="k3-cab"><button type="button" class="k3-f" id="k3sair">Fechar</button><div><h2 id="k3t"></h2><p>Cada casa é um casal.</p></div></div>
<div id="k3busca"><input id="k3q" type="search" placeholder="Procurar nestas casas" aria-label="Procurar nestas casas" autocomplete="off"><div id="k3res"></div></div>
<div id="k3zonas" hidden></div>
<div id="k3tempo" role="group" aria-label="Linha do tempo" hidden><div><button type="button" id="k3toca" aria-label="Ver passar os anos"></button><b id="k3ano"></b><p id="k3novo"></p><button type="button" class="k3-l" id="k3fora">Sair</button></div><input type="range" id="k3anos" step="1" aria-label="Ano"><small id="k3leg"></small></div><p id="k3cred" hidden>Mapa: Esri, HERE, Garmin, © OpenStreetMap</p>
<p id="k3dica">Toque numa casa. Arraste para rodar.</p>
<div id="k3barra"><button type="button" id="k3casa">Todas as casas</button><button type="button" id="k3planta">Planta</button><button type="button" id="k3mapa">No mapa</button><button type="button" id="k3volta" hidden>Voltar ao início</button></div>
<aside id="k3ficha" aria-label="Ficha do casal"><button type="button" id="k3x" aria-label="Fechar ficha"><svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 2l12 12M14 2L2 14"/></svg></button><div id="k3corpo" aria-live="polite"></div></aside>`;
// el: onde se desenha; dados: {titulo,P,K} feito pela página (aqui não há nomes nem se guarda nada)
// op: ficha(id), centrar(c,dados) -> dados novos, sair()
export function abrir(el,dados,op){
if(!document.getElementById('k3css')){const e=document.createElement('style');e.id='k3css';e.textContent=CSS;document.head.append(e)}
el.innerHTML=HTML;const $=q=>el.querySelector(q),inicio=dados,fim=new AbortController(),sinal={signal:fim.signal};let {P,K}=dados,LC=[],RM=22,rafId=0,morto=false;
const ouve=(a,t,f,o)=>a.addEventListener(t,f,{...o,...sinal});
// ---- cena
const cv=$('#k3c'),rd=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'}),movel=el.clientWidth<768,mundo=new T.Group();
rd.setPixelRatio(Math.min(devicePixelRatio,2));rd.shadowMap.enabled=true;rd.shadowMap.type=T.PCFShadowMap;rd.shadowMap.autoUpdate=false;rd.toneMapping=T.NeutralToneMapping;
const cena=new T.Scene(),DIA=C('#ddd5c7'),NOITE=C('#37332f');cena.background=DIA.clone();cena.fog=new T.Fog(DIA.clone(),50,100);cena.add(mundo);
cena.environment=new T.PMREMGenerator(rd).fromScene(new RoomEnvironment(),.04).texture;
const cam=new T.PerspectiveCamera(32,1,.5,500),ctl=new OrbitControls(cam,cv);
Object.assign(ctl,{enableDamping:!calmo,dampingFactor:.08,minDistance:5,maxDistance:200,maxPolarAngle:1.15,minPolarAngle:.02,screenSpacePanning:false,zoomToCursor:true});
const sol=new T.DirectionalLight('#fff0d8',2.5);sol.position.set(-17,25,-10);sol.castShadow=true;sol.shadow.mapSize.setScalar(movel?2048:4096);Object.assign(sol.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:70});sol.shadow.bias=-.0004;sol.shadow.normalBias=.035;sol.shadow.radius=3.5;cena.add(sol);
const vela=new T.PointLight('#ffe0b8',0,9,1.5);cena.add(vela);
const chaoM=new T.MeshStandardMaterial({color:'#cbc2b2',roughness:1}),chao=new T.Mesh(new T.CircleGeometry(240,64),chaoM);chao.rotation.x=-PI/2;chao.receiveShadow=true;cena.add(chao);
const matV=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.86});
// ---- posição de cada casa: anéis, com um pequeno desalinho de aldeia
let casas=[],caixas=[];const acaso=(c,k)=>{const v=Math.sin(c*127.1+k*311.7)*43758.5;return v-Math.floor(v)-.5};
function lugar(c){const g=ger(c),k=c-(1<<g);if(!g)return{pos:V3(0,0,0),yaw:0};const a=PI+(k+.5)/(1<<g)*TAU+acaso(c,1)*[0,0,.12,.09,.06][g],r=RA[g]+acaso(c,2)*[0,0,.4,.6,.9][g];return{pos:V3(Math.sin(a)*r,0,-Math.cos(a)*r),yaw:PI-a+acaso(c,3)*[0,0,.14,.2,.24][g]}}
const ci=(a,b,h,s=24)=>new T.CylinderGeometry(a,b,h,s),mt=(x,y,z)=>new T.Matrix4().setPosition(x,y,z);
function tex(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
// nomes: letra do ecrã por cima do 3D, sempre nítida e do mesmo tamanho; quando dois se tocam, fica o primeiro
let nomes=[];function nome(cls,t,sub,x,y,z,c=0){const e=document.createElement('div');e.className='k3-n '+cls;const b=document.createElement('b');b.textContent=t;e.append(b);if(sub){const m=document.createElement('small');m.textContent=sub;e.append(m)}$('#k3nomes').append(e);const o={e,c,p:V3(x,y,z),w:e.offsetWidth,h:e.offsetHeight,v:-1};nomes.push(o);return o}
function porNomes(az){const L=[],pv=V3(),R={},px=(p,y)=>{pv.set(p.x,y,p.z).project(cam);return[(pv.x+1)/2*larg,(1-pv.y)/2*alt,pv.z]},encosta=(b,x,y,o)=>x<b[2]+4&&x+o.w+4>b[0]&&y<b[3]+1&&y+o.h+1>b[1];
 for(const c of LC){const h=casas[c],m=px(h.pos,0),r=h.w*.42*alt/(2*Math.tan(16*PI/180)*cam.position.distanceTo(h.pos));R[c]=[m[0]-r,m[1]-r*.62,m[0]+r,m[1]+r*.5,r]}
 // longe (telemóvel) o nome vai sozinho e nunca tapa outra casa; ao aproximar aparece o resto
 const peq=LC.length>1&&R[LC[0]][4]<34;if(peq!==porNomes.p||porNomes.l!==nomes){porNomes.p=peq;porNomes.l=nomes;$('#k3nomes').classList.toggle('peq',peq);for(const o of nomes){o.w=o.e.offsetWidth;o.h=o.e.offsetHeight}}
 const ord=nomes.slice().sort((a,b)=>(b.c&&b.c===sobre)-(a.c&&a.c===sobre)||!!b.c-!!a.c),cx=(x,o)=>Math.max(6,Math.min(larg-o.w-6,x-o.w/2));
 for(const o of ord){let v=false,f=null;if((!sel||o.c===sel)&&!(o.c&&ano!==null&&(casas[o.c].v<.5||casas[o.c].p>.5))){const t=[];if(o.c){const h=casas[o.c],r=h.w/2*Math.abs(Math.sin(az-h.yaw))+h.d/2*Math.abs(Math.cos(az-h.yaw))+.15,d={x:Math.sin(az)*r,z:Math.cos(az)*r},a=px({x:h.pos.x+d.x,z:h.pos.z+d.z},0),b=px({x:h.pos.x-d.x,z:h.pos.z-d.z},H);if(a[2]<1&&a[0]>-20&&a[0]<larg+20){const w=R[o.c],m=(w[1]+w[3])/2-o.h/2;t.push([cx(a[0],o),a[1]+3],[cx(b[0],o),b[1]-o.h-2]);if(w[2]+4+o.w<larg)t.push([w[2]+4,m]);if(w[0]-4-o.w>0)t.push([w[0]-4-o.w,m])}}else{const a=px(o.p,0);if(a[2]<1&&a[0]>0&&a[0]<larg)t.push([cx(a[0],o),a[1]+3])}
   const livre=t.filter(q=>q[1]<alt&&q[1]+o.h>0&&!L.some(b=>encosta(b,q[0],q[1],o))),casa=q=>LC.some(c=>c!==o.c&&casas[c].v>.5&&encosta(R[c],q[0],q[1],o));f=livre.find(q=>!casa(q))||(!peq||o.c===sobre&&sobre?o.c||modo==='portugal'?livre[0]:null:null);v=!!f}
  if(v){L.push([f[0],f[1],f[0]+o.w,f[1]+o.h]);o.e.style.transform=`translate(${f[0].toFixed(1)}px,${f[1].toFixed(1)}px)`}if(o.v!==+v){o.v=+v;o.e.style.opacity=+v}}}
function figura(fem,co){const g=new T.Group(),pts=(fem?[[0,0],[.2,0],[.205,.03],[.16,.3],[.085,.56],[.05,.6],[0,.6]]:[[0,0],[.13,0],[.14,.03],[.135,.3],[.13,.55],[.06,.63],[0,.63]]).map(p=>new T.Vector2(...p)),m=new T.MeshStandardMaterial({color:co,roughness:.6});
 const b=new T.Mesh(new T.LatheGeometry(pts,28),m),h=new T.Mesh(new T.SphereGeometry(.115,24,16),m);h.position.y=fem?.71:.75;b.castShadow=h.castShadow=true;g.add(b,h);return g}
function construir(){const pais=modo==='portugal',zona=ZONAS[modo];LC=pais?[]:zona?zona.casas:Object.keys(K).map(Number);RM=pais?34:zona?zona.raio:Math.max(6,RA[Math.max(...LC.map(ger))]);chao.visible=!pais&&!zona;const sm=sol.shadow.camera,sl=Math.max(26,RM+6);Object.assign(sm,{left:-sl,right:sl,top:sl,bottom:-sl,far:70+sl});sm.updateProjectionMatrix();zonasUI();if(pais)return portugal();if(zona)chaoDaZona(zona);$('#k3t').textContent=dados.titulo;$('#k3volta').hidden=dados===inicio;
 for(const c of LC){const k=K[c],g=ger(c),{pos,yaw}=zona?zona.pos[c]:lugar(c),w=[5,4.5,4.2,4.1,4][g],d=[3.6,3.3,3.1,3.1,3][g],co=cor(c),esc=co.clone().multiplyScalar(.42),piso=co.clone().lerp(CREME,.7),s=c===1?-1:1;
  const G=new T.Group();G.position.copy(pos);G.rotation.y=yaw;mundo.add(G);const ma=new Malha();
  const cx=(x0,x1,z0,z1,y0,y1,q)=>{const e=new T.BoxGeometry(x1-x0,y1-y0,z1-z0);ma.junta(e,mt((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),q)};
  const par=(x0,x1,z0,z1,y=H)=>{cx(x0,x1,z0,z1,0,y,co);cx(x0,x1,z0,z1,y,y+.018,CREME)};
  // parede com um vão: porta (sill 0) ou janela. eixo x ou z
  const lado=(eixo,fixo,a,b,vaos)=>{let p=a;for(const[v,l,sil]of[...vaos,[b+1,0,0]]){const q=Math.min(v-l/2,b);if(q>p)eixo?par(fixo-E,fixo+E,p,q):par(p,q,fixo-E,fixo+E);if(sil)eixo?par(fixo-E,fixo+E,q,v+l/2,sil):par(q,v+l/2,fixo-E,fixo+E,sil);p=v+l/2}};
  cx(-w/2-.1,w/2+.1,-d/2-.1,d/2+.1,0,.05,piso);
  const PO=.72,portas=[[0,-d/2,0]],tem=n=>!!K[n];
  if(c===1){lado(0,-d/2,-w/2,w/2,[[-1.5,.9,.36],[1.5,.9,.36]]);portas.length=0;lado(0,d/2,-w/2,w/2,[[0,PO,0]]);portas.push([0,d/2,0]);for(const[x,n]of[[-w/2,2],[w/2,3]]){lado(1,x,-d/2+E,d/2-E,[tem(n)?[0,PO,0]:[0,.9,.36]]);if(tem(n))portas.push([x,0,1,n])}}
  else{lado(0,-d/2,-w/2,w/2,[[0,PO,0]]);const v=[[-w/4-.1,2*c+1],[w/4+.1,2*c]];lado(0,d/2,-w/2,w/2,v.map(([x,n])=>tem(n)?[x,PO,0]:[x,.95,.36]));for(const[x,n]of v)if(tem(n))portas.push([x,d/2,0,n]);for(const x of[-w/2,w/2])lado(1,x,-d/2+E,d/2-E,[[-.35,.9,.36]]);cx(-E*.8,E*.8,d/2-d*.38,d/2-E,0,H,co);cx(-E*.8,E*.8,d/2-d*.38,d/2-E,H,H+.018,CREME)}
  // só entra na casa o que entra na história
  for(const[p,l]of[[k.ele,s],[k.ela,-s]])if(OBJ[p.obj]){const z=c===1?-.95:.42,x=l*(w/2-(p.obj==='barco'||p.obj==='bicicleta'?.62:.68)),rot=new T.Matrix4().makeRotationY(l*PI/2).setPosition(x,.05,z),es=new T.Matrix4().makeScale(.8,.8,.8);
   if(c===1){rot.makeRotationY(PI).setPosition(l*(w/2-.95),.05,-d/2+.55)}
   OBJ[p.obj]((ge,X,Y,Z,q,rx=0)=>{const t=Math.min(1,(q.r*.3+q.g*.59+q.b*.11)*1.15);ma.junta(ge,rot.clone().multiply(es).multiply(new T.Matrix4().makeRotationX(rx).setPosition(X,Y,Z)),esc.clone().lerp(CREME,t*.58))})}
  const mm=matV(),me=new T.Mesh(ma.geo(),mm);me.castShadow=me.receiveShadow=true;G.add(me);
  const pm=new T.MeshStandardMaterial({color:esc,roughness:.7}),folhas=[];
  for(const[x,z,eixo]of portas){const h=new T.Group();h.position.set(eixo?x:x-PO/2,.05,eixo?z-PO/2:z);h.userData.b=eixo?-PI/2:0;const sn=(eixo?Math.sign(x):Math.sign(z))*-1;h.userData.s=eixo?-sn*-1:sn;const f=new T.Mesh(new T.BoxGeometry(PO,H-.1,.045),pm);f.position.set(PO/2,(H-.1)/2,0);f.castShadow=true;h.add(f);G.add(h);folhas.push(h)}
  const figs=[];for(const[p,l]of[[k.ele,s],[k.ela,-s]])if(!p.desc){const f=figura(p.fem,p.fem?CREME:esc);f.userData={l,x0:l*.78,z0:-.55+acaso(p.n,4)*.5};f.position.set(f.userData.x0,.05,f.userData.z0);G.add(f);figs.push(f)}
  nome('',k.nome,zona?k.terra.lugar||k.terra.nome:k.sub,pos.x,0,pos.z,c);
  const cb=new T.Mesh(new T.BoxGeometry(w+.5,H,d+.9),new T.MeshBasicMaterial());cb.position.y=H/2;cb.visible=false;cb.userData.c=c;G.add(cb);caixas.push(cb);
  casas[c]={v:1,p:0,me,k,G,mm,pm,figs,folhas,w,d,pos,yaw,portas,s,co,abre:.35,luz:1,brilho:0,sel:0}}
 // caminhos: ligam a porta de cada casal à casa dos pais
 mundo.updateMatrixWorld(true);const cm=new Malha(),tc=C('#fffaf0');
 for(const c of LC)if(c>1&&casas[c>>1]){const f=casas[c],p=casas[c>>1],q=p.portas.find(o=>o[3]===c),a=p.G.localToWorld(V3(q[0],0,q[1])),na=(q[2]?V3(Math.sign(q[0]),0,0):V3(0,0,1)).applyQuaternion(p.G.quaternion),b=f.G.localToWorld(V3(0,0,-f.d/2)),nb=V3(0,0,-1).applyQuaternion(f.G.quaternion),L=a.distanceTo(b)*.45;
  const cu=new T.CubicBezierCurve3(a,a.clone().addScaledVector(na,L),b.clone().addScaledVector(nb,L),b);f.cam=cu;const n=22;let e0,d0;for(let i=0;i<=n;i++){const o=cu.getPoint(i/n),t=cu.getTangent(i/n),s=V3(-t.z,0,t.x).multiplyScalar(.24),e=o.clone().add(s).setY(.012),h=o.clone().sub(s).setY(.012);if(i)cm.quad(e0,e,h,d0,V3(0,1,0),tc);e0=e;d0=h}}
 const me=new T.Mesh(cm.geo(),new T.MeshStandardMaterial({vertexColors:true,roughness:1}));me.receiveShadow=true;mundo.add(me);caminhos=me;
 // árvores, poucas e sem cor forte
 const am=new Malha(),vt=C('#8f9684'),tr=C('#6d6256');for(let i=0,n=0;i<900&&!zona&&n<12+RM*1.3;i++){const a=(acaso(i,7)+.5)*TAU,r=3.6+(acaso(i,8)+.5)*(RM+.5),x=Math.sin(a)*r,z=Math.cos(a)*r;let ok=true;for(const c of LC){if(!ok)break;if(Math.hypot(casas[c].pos.x-x,casas[c].pos.z-z)<3.5)ok=false;if(ok&&casas[c].cam)for(let j=0;j<=8;j++){const o=casas[c].cam.getPoint(j/8);if(Math.hypot(o.x-x,o.z-z)<.85)ok=false}}
  for(const t of arv)if(Math.hypot(t[0]-x,t[1]-z)<1.5)ok=false;if(!ok)continue;arv.push([x,z]);n++;const e=.75+(acaso(i,9)+.5)*.6;am.junta(ci(.045,.06,.7*e,10),mt(x,.35*e,z),tr);am.junta(new T.SphereGeometry(.46*e,26,18),mt(x,1.02*e,z),vt)}
 const ar=new T.Mesh(am.geo(),new T.MeshStandardMaterial({vertexColors:true,roughness:.95}));ar.castShadow=ar.receiveShadow=true;mundo.add(ar);
 // visitas: gente a caminho da casa uns dos outros
 const sb=new T.MeshBasicMaterial({color:'#2a231c',transparent:true,opacity:.2,depthWrite:false});
 [2,3,5,6,9,12,17,22,28,30].filter(c=>casas[c]&&casas[c].cam).forEach((c,i)=>{const f=figura(i%2,i%3?C('#4a4138'):CREME);f.scale.setScalar(.72);f.traverse(o=>o.castShadow=false);const b=new T.Mesh(new T.CircleGeometry(.24,20),sb);b.rotation.x=-PI/2;b.position.set(.08,.02,.05);f.add(b);mundo.add(f);andam.push({f,c,t:i*.37%1,v:(.05+.012*(i%4)),dir:i%2?1:-1,pausa:0})})
}
let arv=[],andam=[];
function limpar(){mundo.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose()}});mundo.clear();casas=[];caixas=[];arv=[];andam=[];nomes=[];tel=[];caminhos=null;$('#k3nomes').textContent=''}
// ---- mapa: as mesmas casas, pousadas na terra onde o casal viveu
let modo='aldeia',ZONAS=[];const mx=lon=>(lon+180)/360,my=lat=>{const f=lat*PI/180;return(1-Math.log(Math.tan(f)+1/Math.cos(f))/PI)/2},TERRA=40075;
function zonear(){ZONAS=[];const T=new Map();for(const c of Object.keys(K).map(Number)){const t=K[c].terra;if(!t)continue;if(!T.has(t.nome))T.set(t.nome,{...t,casas:[]});T.get(t.nome).casas.push(c)}
 const km=(a,b)=>Math.hypot((a.lat-b.lat)*111,(a.lon-b.lon)*111*Math.cos(a.lat*PI/180)),resta=[...T.values()].sort((a,b)=>b.casas.length-a.casas.length);
 while(resta.length){const g=[resta.shift()];for(let i=0;i<g.length;i++)for(let j=resta.length-1;j>=0;j--)if(km(g[i],resta[j])<15)g.push(...resta.splice(j,1));
  const la=g.map(t=>t.lat),lo=g.map(t=>t.lon),lat=(Math.min(...la)+Math.max(...la))/2,lon=(Math.min(...lo)+Math.max(...lo))/2,U=TERRA*Math.cos(lat*PI/180)/.4,z={terras:g,lat,lon,U,km:.4,casas:g.flatMap(t=>t.casas),pos:{},nome:g.length>2?g.slice(0,-1).map(t=>t.nome).join(', ')+' e '+g[g.length-1].nome:g.map(t=>t.nome).join(' e ')};
  const L=[];for(const t of g){t.x=(mx(t.lon)-mx(lon))*U;t.z=(my(t.lat)-my(lat))*U;const lg=[...new Set(t.casas.map(c=>K[c].terra.lugar))];t.casas.forEach((c,i)=>{const a=lg.indexOf(K[c].terra.lugar)/lg.length*TAU+i*.12;L.push({c,t,x:t.x+Math.sin(a)*(5+i*.2),z:t.z+Math.cos(a)*(5+i*.2)})})}
  // afasta as casas umas das outras e do nome da terra, sem as deixar fugir
  for(let n=0;n<400;n++){for(const a of L){for(const b of L)if(a.c<b.c){const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||.01,f=6.7-d;if(f>0){const u=f/2/d;a.x-=dx*u;a.z-=dz*u;b.x+=dx*u;b.z+=dz*u}}
    for(const t of g){const dx=a.x-t.x,dz=a.z-t.z+1.1,d=Math.hypot(dx,dz)||.01;if(d<6){a.x+=dx/d*(6-d);a.z+=dz/d*(6-d)}}a.x+=(a.t.x-a.x)*.012;a.z+=(a.t.z-a.z)*.012}}
  const mxr=[Math.min(...L.map(a=>a.x)),Math.max(...L.map(a=>a.x))],mzr=[Math.min(...L.map(a=>a.z)),Math.max(...L.map(a=>a.z))],ox=(mxr[0]+mxr[1])/2,oz=(mzr[0]+mzr[1])/2;z.ox=ox;z.oz=oz;g.forEach(t=>{t.x-=ox;t.z-=oz});L.forEach(a=>{a.x-=ox;a.z-=oz});
  for(const a of L){const f=L.find(o=>o.c===a.c>>1);z.pos[a.c]={pos:V3(a.x,0,a.z),yaw:f?Math.atan2(a.x-f.x,a.z-f.z):acaso(a.c,3)*.8}}
  z.raio=Math.max(9,...L.map(a=>Math.max(Math.abs(a.x),Math.abs(a.z))+3));ZONAS.push(z)}
 ZONAS.sort((a,b)=>b.casas.length-a.casas.length)}
// imagem do mapa, clara e sem cor: a mesma origem que a app já usa em «Terras da família»
function fundo(lat,lon,U,z,n,ox,oz,y){const cv2=document.createElement('canvas');cv2.width=cv2.height=n*256;const x=cv2.getContext('2d');x.fillStyle='#e6e2da';x.fillRect(0,0,cv2.width,cv2.width);const t=new T.CanvasTexture(cv2);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
 let tm=0;const manda=()=>{tm=tm||setTimeout(()=>{tm=0;if(!morto){t.needsUpdate=true;sujo=true}},180)};
 const N=2**z,X=Math.round(mx(lon)*N-n/2),Y=Math.round(my(lat)*N-n/2),L=n/N*U,h=(p,i,j)=>new Promise((s,e)=>{const m=new Image();m.crossOrigin='anonymous';m.onload=()=>s(m);m.onerror=e;m.src=`https://server.arcgisonline.com/ArcGIS/rest/services/${p}/MapServer/tile/${z}/${Y+j}/${X+i}`});
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)Promise.all([h('Canvas/World_Light_Gray_Base',i,j),h('Elevation/World_Hillshade',i,j).catch(()=>null)]).then(([a,b])=>{if(morto)return;x.drawImage(a,i*256,j*256);if(b){x.globalCompositeOperation='multiply';x.globalAlpha=.8;x.drawImage(b,i*256,j*256);x.globalCompositeOperation='source-over';x.globalAlpha=1}manda()}).catch(()=>{});
 const m=new T.Mesh(new T.PlaneGeometry(L,L),new T.MeshStandardMaterial({map:t,color:'#fff3df',roughness:1}));m.rotation.x=-PI/2;m.receiveShadow=true;m.position.set((X/N-mx(lon))*U+L/2-ox,y,(Y/N-my(lat))*U+L/2-oz);mundo.add(m)}
const conta=n=>n===1?'1 casa':n+' casas';
function chaoDaZona(z){fundo(z.lat,z.lon,z.U,9,5,z.ox,z.oz,-.06);if(movel)fundo(z.lat,z.lon,z.U,12,7,z.ox,z.oz,-.02);else fundo(z.lat,z.lon,z.U,13,10,z.ox,z.oz,-.02);for(const t of z.terras){nome('k3-tr',t.nome,'',t.x,0,t.z+1.45);const p=new T.Mesh(new T.CircleGeometry(.22,28),new T.MeshBasicMaterial({color:'#7a5c2b'}));p.rotation.x=-PI/2;p.position.set(t.x,.02,t.z+1.25);mundo.add(p)}}
// Portugal inteiro: cada telhado é uma casa, com a cor dela
function portugal(){const lat=39.6,lon=-7.95,U=TERRA*Math.cos(lat*PI/180)/8.4;fundo(lat,lon,U,5,4,0,0,-.06);fundo(lat,lon,U,8,8,0,0,-.02);
 ZONAS.forEach((z,i)=>{if(z.lat<36.8||z.lat>42.3||z.lon<-9.8||z.lon>-6)return;const x=(mx(z.lon)-mx(lon))*U,y=(my(z.lat)-my(lat))*U,q=Math.ceil(Math.sqrt(z.casas.length));z.casas.forEach((c,k)=>{const ma=new Malha(),a=(k%q-(q-1)/2)*2.1,b=(Math.floor(k/q)-(q-1)/2)*2.1;ma.junta(new T.BoxGeometry(1.4,1.15,1.4),mt(0,.57,0),CREME);ma.junta(new T.ConeGeometry(1.2,.95,4).rotateY(PI/4),mt(0,1.62,0),cor(c));
   const mm=matV(),m=new T.Mesh(ma.geo(),mm);m.position.set(x+a,0,y+b);m.castShadow=m.receiveShadow=true;mundo.add(m);tel.push({c,z:i,G:m,me:m,mm,v:1,p:0})});
  nome('k3-zn',z.nome,conta(z.casas.length),x,0,y+q*1.07).z=i;
  const b=new T.Mesh(new T.BoxGeometry(q*2.1+1.5,2.2,q*2.1+1.5),new T.MeshBasicMaterial());b.position.set(x,.8,y);b.visible=false;b.userData.z=i;mundo.add(b);caixas.push(b)})}
function zonasUI(){const e=$('#k3zonas'),m=modo!=='aldeia',sem=Object.keys(K).length-ZONAS.reduce((n,z)=>n+z.casas.length,0);el.classList.toggle('mapa',m);e.hidden=!m;$('#k3cred').hidden=!m;$('#k3mapa').setAttribute('aria-pressed',m);$('#k3mapa').hidden=!ZONAS.length;
 const T0=anosMapa();if(!m||!T0.length)tempo(null);else{e.hidden=ano!==null;$('#k3tempo').hidden=ano===null}
 if(m)e.innerHTML=(T0.length?'<button type="button" id="k3abreT">Linha do tempo</button>':'')+[['portugal','Portugal'],...ZONAS.map((z,i)=>[i,`${z.nome} · ${z.casas.length}`])].map(([v,t])=>`<button type="button" data-z="${v}" aria-pressed="${v===modo}">${esc(t)}</button>`).join('')+(sem?`<span>${conta(sem)+' sem terra no mapa'}</span>`:'')}
// ---- linha do tempo: a casa levanta-se no primeiro ano que a árvore tem e fica transparente depois do último
const anosMapa=()=>ZONAS.flatMap(z=>z.casas).map(c=>K[c].anos).filter(Boolean).map(a=>a.ini),HOJE=new Date().getFullYear();
const noAno=c=>{const a=K[c].anos;return ano===null||c===sel?[1,0]:!a||ano<a.ini?[0,0]:[1,a.fim!==null&&ano>a.fim?1:0]};
const PLAY='<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2l10 6-10 6z"/></svg>',PAUSA='<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M3 2h3.5v12H3zM9.500 2H13v12H9.500z"/></svg>';
function tocar(v){toca=v;const b=$('#k3toca');b.innerHTML=v?PAUSA:PLAY;b.setAttribute('aria-label',v?'Parar':'Ver passar os anos')}
function tempo(a,corre){const liga=a!==null&&ano===null;ano=a;const m=modo!=='aldeia';$('#k3tempo').hidden=a===null||!m;$('#k3zonas').hidden=a!==null||!m;if(a===null)tocar(false);sujo=true;sombra=Math.max(sombra,4);if(a===null){for(const o of nomes)if(o.z>=0)rotulo(o,conta(ZONAS[o.z].casas.length));return}
 const r=$('#k3anos'),y=Math.round(a),L=modo==='portugal'?ZONAS.flatMap(z=>z.casas):ZONAS[modo].casas;if(liga){const I=anosMapa();r.min=Math.min(...I)-2;r.max=HOJE}if(!corre||+r.value!==y)r.value=y;r.setAttribute('aria-valuetext',y);if($('#k3ano').textContent===String(y)&&!liga&&aFim===modo)return;aFim=modo;$('#k3ano').textContent=y;
 const viv=c=>{const k=K[c].anos;return k&&y>=k.ini&&(k.fim===null||y<=k.fim)},N=L.filter(c=>K[c].anos&&K[c].anos.ini<=y&&y-K[c].anos.ini<7).sort((p,q)=>K[q].anos.ini-K[p].anos.ini),c=N[0],n=L.filter(viv).length,sem=L.filter(c=>!K[c].anos).length;
 $('#k3novo').textContent=c?`${K[c].anos.ini}: ${K[c].nome}, ${K[c].terra.lugar||K[c].terra.nome}`:n?conta(n)+' nesta altura':'Nenhuma casa nesta altura';$('#k3leg').textContent=`${conta(n)} neste ano, pelas datas da árvore.${sem?` ${conta(sem)} sem datas.`:''}`;
 for(const o of nomes)if(o.z>=0)rotulo(o,conta(ZONAS[o.z].casas.filter(viv).length).replace(/^0 casas$/,'nenhuma casa'))}
function rotulo(o,t){const e=o.e.querySelector('small');if(e.textContent!==t){e.textContent=t;o.w=o.e.offsetWidth}}
function mudar(m){sel=0;sobre=0;ficha(0);limpar();modo=m;construir();if(ano!==null){tempo(ano);for(const q of[...tel,...casas.filter(Boolean)])[q.v,q.p]=noAno(q.c||casas.indexOf(q))}sombra=4;sujo=true}
function verMapa(m,fica){mudar(m);noite=0;if(!fica){cam.position.copy(ctl.target.set(0,0,0)).add(V3(0,longe()*1.05,longe()*.1));mostra(m==='portugal'?.85:.7,0,1500)}}
function trocar(d){if(!d||!d.K||!d.K[1])return;tempo(null);sel=0;sobre=0;limpar();dados=d;({P,K}=d);modo='aldeia';zonear();construir();ficha(0);noite=0;sombra=4;sujo=true;tudo()}
// ---- movimento
let ano=null,toca=false,aFim=0,caminhos=null,tel=[];
let sel=0,sobre=0,voo=null,ox=0,oy=0,noite=0,larg=1,alt=1,sujo=true,sombra=3;
const linha=c=>{const l=[];while(c){l.push(c);c>>=1}return l};
function medir(){larg=el.clientWidth||1;alt=el.clientHeight||1;rd.setSize(larg,alt,false);cam.aspect=larg/alt;cam.updateProjectionMatrix();sujo=true}
const desvio=()=>!sel?[0,0]:larg>=768?[195,0]:[0,Math.min(alt*.25,210)];
const longe=()=>{const v=Math.tan(16*PI/180);return Math.min(195,Math.max((RM+2)/v*(larg>=768?.97:.86),(RM+2.6)/(v*cam.aspect)*1.09))};
const olho=new T.PerspectiveCamera(32,1,.5,500);
function cabe(phi,th){const pt=[];if(modo==='portugal'){const U=TERRA*Math.cos(39.6*PI/180)/8.4;for(const[a,o]of[[42.1,-9.3],[42.1,-6.2],[37,-9.3],[37,-6.9]])pt.push(V3((mx(o)-mx(-7.95))*U,0,(my(a)-my(39.6))*U))}
 for(const c of LC){const h=casas[c],co=Math.cos(h.yaw),si=Math.sin(h.yaw);for(const x of[-h.w/2,h.w/2])for(const z of[-h.d/2,h.d/2])for(const y of[0,H])pt.push(V3(h.pos.x+x*co+z*si,y,h.pos.z-x*si+z*co))}
 for(const o of nomes)if(!o.c&&modo!=='portugal')pt.push(o.p.clone());
 const g=larg>=768,x0=g?70:46,x1=larg-x0,y0=(g?92:138)+(op.topo||0),y1=alt-(op.fundo||0)-(ano!==null?g?236:232:modo!=='aldeia'?g?190:172:g?130:120),alvo=V3(0,0,0),v=V3(),rc=new T.Raycaster(),pl=new T.Plane(V3(0,1,0),0),chaoEm=(x,y)=>{rc.setFromCamera(new T.Vector2(x/larg*2-1,1-y/alt*2),olho);return rc.ray.intersectPlane(pl,V3())};let r=60;olho.aspect=larg/alt;olho.updateProjectionMatrix();
 for(let n=0;n<14;n++){olho.position.setFromSpherical(new T.Spherical(r,phi,th)).add(alvo);olho.lookAt(alvo);olho.updateMatrixWorld(true);let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of pt){v.copy(p).project(olho);const x=(v.x+1)/2*larg,y=(1-v.y)/2*alt;a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,y);d=Math.max(d,y)}
  const de=chaoEm((a+b)/2,(c+d)/2),pa=chaoEm((x0+x1)/2,(y0+y1)/2);if(de&&pa)alvo.add(de.sub(pa).clampLength(0,20));r=Math.min(190,Math.max(16,r*Math.max((b-a)/(x1-x0),(d-c)/(y1-y0))))}
 return[alvo,r]}
const rumo=()=>Math.atan2(cam.position.x-ctl.target.x,cam.position.z-ctl.target.z);
function voar(alvo,r,phi,th,dur=1250){const s=new T.Spherical().setFromVector3(cam.position.clone().sub(ctl.target));let d=th-s.theta;d-=TAU*Math.round(d/TAU);voo={t0:performance.now(),dur:calmo?1:dur,a0:ctl.target.clone(),a1:alvo,s0:s,r,phi,d}}
const mostra=(phi,th,dur)=>{const[a,r]=cabe(phi,th);voar(a,r,phi,th,dur)},tudo=()=>mostra(modo==='aldeia'?.74:modo==='portugal'?.85:.7,rumo());
function escolher(c){if(c)tocar(false);if(c&&!casas[c]){const z=ZONAS.findIndex(o=>o.casas.includes(c));mudar(modo!=='aldeia'&&z>=0?z:'aldeia')}sel=c;sobre=0;ficha(c);sombra=80;if(!c)return;const q=casas[c],a=c===1||modo!=='aldeia'?rumo():Math.atan2(q.pos.x,q.pos.z);
 let th=a;if(c>1){const d=rumo()-a,e=d-TAU*Math.round(d/TAU);th=a+Math.max(-.65,Math.min(.65,e))}voar(q.pos.clone().setY(.2),(cam.aspect<.8?18:12.5)+(c===1?1.5:0),.72,th)}
const facil=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;let ant=0,impar=0;
const B1=C('#fff'),tmp=new T.Color();
function quadro(t){if(morto)return;rafId=requestAnimationFrame(quadro);const dt=Math.min(.05,(t-ant)/1000);ant=t;let vivo=false;const k=calmo?1:1-Math.exp(-dt*5.5),ap=(v,a)=>Math.abs(a-v)<.002?a:(vivo=true,v+(a-v)*k);
 if(voo){const u=Math.min(1,(performance.now()-voo.t0)/voo.dur),e=facil(u);ctl.target.lerpVectors(voo.a0,voo.a1,e);cam.position.setFromSpherical(new T.Spherical(voo.s0.radius+(voo.r-voo.s0.radius)*e,voo.s0.phi+(voo.phi-voo.s0.phi)*e,voo.s0.theta+voo.d*e)).add(ctl.target);if(u>=1)voo=null;vivo=true}
 if(ctl.update())vivo=true;const c=ctl.target,h=Math.hypot(c.x,c.z);const lm=RM+9;if(h>lm&&!voo){c.x*=lm/h;c.z*=lm/h}
 // anoitece à volta da casa escolhida
 noite=ap(noite,sel?1:0);const[dx,dy]=desvio();ox=ap(ox,dx);oy=ap(oy,dy);
 sol.intensity=2.5-2.02*noite;cena.environmentIntensity=.62-.4*noite;cena.background.copy(DIA).lerp(NOITE,noite);cena.fog.color.copy(cena.background);chaoM.color.set('#cbc2b2');
 const lin=new Set(linha(sel)),az=Math.atan2(cam.position.x-c.x,cam.position.z-c.z),po=Math.min(1.1,ctl.getPolarAngle()),di=cam.position.distanceTo(c),es=Math.min(1.35,Math.max(.6,di/50)),plano=Math.max(0,1-po/.35);
 if(toca){tempo(Math.min(HOJE,ano+dt*9),true);if(ano>=HOJE)tocar(false);vivo=true}
 if(caminhos)caminhos.visible=ano===null;for(const a of andam)a.f.visible=ano===null;
 for(const q of tel.length?tel:casas){if(!q)continue;const[v,p]=noAno(q.c||casas.indexOf(q)),v0=q.v,p0=q.p;q.v=ap(q.v,v);q.p=ap(q.p,p);if(q.v===v0&&q.p===p0&&q.feito)continue;q.feito=true;sombra=Math.max(sombra,2);q.G.visible=q.v>.01;q.G.scale.set(1,Math.max(.01,q.v),1);q.me.castShadow=q.p<.5;for(const m of[q.mm,q.pm])if(m){const t=q.p>0;if(m.transparent!==t){m.transparent=t;m.needsUpdate=true}m.opacity=1-.72*q.p}if(q.figs)for(const f of q.figs)f.visible=q.p<.5;if(q.folhas)for(const f of q.folhas)f.children[0].castShadow=q.p<.5}
 for(const i of LC){const q=casas[i],na=lin.has(i);q.sel=ap(q.sel,i===sel?1:0);q.brilho=ap(q.brilho,i===sel?.16:na?.16:i===sobre?.09:0);q.mm.emissive.copy(q.co).lerp(B1,.25).multiplyScalar(q.brilho);
  q.luz=ap(q.luz,!sel||na?1:.42);
  const ab=i===sel?1.75:i===sobre?1.0:.4;const a0=q.abre;q.abre=ap(q.abre,ab);if(a0!==q.abre)sombra=Math.max(sombra,2);q.folhas.forEach(f=>f.rotation.y=f.userData.b+f.userData.s*q.abre);
  if(q.sel>0){const b=calmo?0:Math.sin(t*.0021),e=q.sel;q.figs.forEach((f,j)=>{const u=f.userData,x=q.figs.length>1?u.l*.29:u.l*.35;f.position.x=u.x0+(x-u.x0)*e;f.position.z=u.z0+(-.42-u.z0)*e;f.position.y=.05+(e<1?Math.abs(Math.sin(e*PI*3))*.05:0);f.rotation.z=e*(j?-1:1)*(q.figs.length>1?.05+b*.035:b*.03)})}
  if(q.sel>0&&q.sel<1)sombra=Math.max(sombra,2)}
 if(sel){const q=casas[sel];vela.position.set(q.pos.x,1.7,q.pos.z);if(!calmo)vivo=true}vela.intensity=ap(vela.intensity/10,sel?1.25:0)*10;
 // visitas a caminho
 if(!calmo||quadro.n<2){for(const a of andam){if(a.pausa>0){a.pausa-=dt;continue}a.t+=dt*a.v*a.dir*1.6;if(a.t>1||a.t<0){a.t=Math.max(0,Math.min(1,a.t));a.dir*=-1;a.pausa=1.2+a.v*20}const o=casas[a.c].cam.getPoint(a.t);a.f.position.set(o.x,Math.abs(Math.sin(a.t*70))*.045,o.z);a.f.rotation.z=Math.sin(a.t*70)*.05}if(!calmo)vivo=true}
 quadro.n++;if(sel){if(!calmo&&!(impar&3))sombra=Math.max(sombra,1)}
 if(sombra>0){sombra--;rd.shadowMap.needsUpdate=true;vivo=true}
 impar++;if((vivo||sujo)&&(voo||sel||sujo||ctl.mexe||impar&1||noite>0)){sujo=false;cena.fog.near=di*1.25;cena.fog.far=di*2.7;cam.setViewOffset(larg,alt,ox,oy,larg,alt);rd.render(cena,cam);porNomes(az)}}
quadro.n=0;ctl.addEventListener('change',()=>ctl.mexe=true);ctl.addEventListener('end',()=>setTimeout(()=>ctl.mexe=false,600));
// ---- ficha do casal
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),junto=k=>k.ele.desc?k.ela.nome:k.ela.desc?k.ele.nome:`${k.ele.nome} e ${k.ela.nome}`;
const pessoa=p=>p.desc?`<section class="k3-p"><h3>Por descobrir</h3><p class="k3-nt">A árvore ainda não tem o nome ${p.fem?'dela':'dele'}.</p></section>`:`<section class="k3-p"><h3>${esc(p.completo)}</h3>${p.anos?`<p class="k3-an">${esc(p.anos)}</p>`:''}${p.mem?`<p class="k3-mem">${esc(p.mem)}</p>`:''}${p.obj?`<p class="k3-nt">Na casa: ${esc(p.coisa)}. A ficha diz «${esc(p.frase)}».</p>`:''}${p.nota?`<p class="k3-nt">${esc(p.nota)}</p>`:''}<button type="button" class="k3-l" data-id="${esc(p.id)}">Abrir a ficha</button></section>`;
const vai=(c,t)=>K[c]?`<button type="button" class="k3-porta" data-c="${c}"><i style="background:#${cor(c).getHexString()}"></i><span><small>${esc(t)}</small><b>${esc(junto(K[c]))}</b></span></button>`:'';
function ficha(c){el.classList.toggle('aberta',!!c);$('#k3ficha').inert=!c;$('#k3dica').classList.add('ida');if(!c)return;const k=K[c],fi=c>1?P[c]:null;
 $('#k3corpo').innerHTML=`<p class="k3-rel">${esc(k.rel)}</p><h2 tabindex="-1">Casa de ${esc(junto(k))}</h2>${k.texto?`<p class="k3-sub">${esc(k.texto)}</p>`:''}
 ${k.terra?`<p class="k3-sub k3-t"><b>${esc([k.terra.lugar,k.terra.nome].filter(Boolean).join(', '))}</b>: ${esc(k.terra.por)}.${modo==='aldeia'?` <button type="button" class="k3-l" data-mapa="${c}">Ver no mapa</button>`:''}</p>`:''}${k.moradas&&k.moradas.length?`<div class="k3-m"><b>Onde viveram</b><ol>${k.moradas.map(([l,q])=>`<li>${esc(l)}${q?`<small>${esc(q)}</small>`:''}</li>`).join('')}</ol></div>`:''}${pessoa(k.ele)}${pessoa(k.ela)}<div class="k3-portas">${fi?vai(c>>1,`Casa ${fi.fem?'da filha':'do filho'}`):''}${vai(2*c,`Pais de ${k.ele.nome}`)}${vai(2*c+1,`Pais de ${k.ela.nome}`)}${c>1?'<button type="button" class="k3-l" data-centro="'+c+'">Pôr esta casa ao centro e ver mais para trás</button>':''}</div>`;$('#k3corpo').scrollTop=0}
// ---- comandos
const raio=new T.Raycaster(),pt=new T.Vector2();function apanha(e){pt.set((e.clientX-el.getBoundingClientRect().left)/larg*2-1,1-(e.clientY-el.getBoundingClientRect().top)/alt*2);raio.setFromCamera(pt,cam);const h=raio.intersectObjects(caixas.filter(o=>!(o.userData.c&&casas[o.userData.c].v<.5)),false)[0],u=h&&h.object.userData;return!h?0:u.z>=0?-1-u.z:u.c}
let ini=null,dedos=0;ouve(cv,'pointerdown',e=>{dedos++;ini=dedos>1?null:[e.clientX,e.clientY];voo=null;$('#k3dica').classList.add('ida')});
ouve(window,'pointerup',e=>{dedos=Math.max(0,dedos-1);if(ini&&e.target===cv&&Math.hypot(e.clientX-ini[0],e.clientY-ini[1])<7){const n=apanha(e);if(n<0)verMapa(-1-n);else if(n&&n!==sel)escolher(n);else if(!n&&sel)fechar()}ini=null});
ouve(window,'pointercancel',()=>{dedos=0;ini=null});ouve(cv,'wheel',()=>voo=null,{passive:true});
ouve(cv,'pointermove',e=>{if(e.pointerType!=='mouse'||e.buttons)return;const n=apanha(e);if(n!==sobre){sobre=n;cv.style.cursor=n?'pointer':'grab';sujo=true}});ouve(cv,'pointerleave',()=>{sobre=0;sujo=true});
function fechar(){escolher(0);tudo()}
ouve(el,'click',e=>{const w=e.target.closest('[data-mapa]');if(w){const c=+w.dataset.mapa;verMapa(ZONAS.findIndex(z=>z.casas.includes(c)),true);return escolher(c)}const f=e.target.closest('[data-id]');if(f)return op.ficha(f.dataset.id);const m=e.target.closest('[data-centro]');if(m)return trocar(op.centrar(+m.dataset.centro,dados));const b=e.target.closest('[data-c]');if(b){escolher(+b.dataset.c);$('#k3corpo h2').focus({preventScroll:true})}});
$('#k3x').onclick=()=>fechar();$('#k3casa').onclick=()=>{if(modo!=='aldeia')mudar('aldeia');fechar()};$('#k3mapa').onclick=()=>verMapa(0);ouve($('#k3zonas'),'click',e=>{const b=e.target.closest('[data-z]');if(b)verMapa(b.dataset.z==='portugal'?'portugal':+b.dataset.z)});$('#k3planta').onclick=()=>{escolher(0);mostra(.02,0)};
ouve($('#k3zonas'),'click',e=>{if(e.target.closest('#k3abreT')){tempo(+Math.min(...anosMapa())-2);tocar(true);tudo();$('#k3toca').focus({preventScroll:true})}});$('#k3fora').onclick=()=>{tempo(null);tudo();$('#k3abreT').focus({preventScroll:true})};$('#k3toca').onclick=()=>{if(!toca&&ano>=HOJE)tempo(+$('#k3anos').min);tocar(!toca)};$('#k3anos').oninput=e=>{tocar(false);tempo(+e.target.value)};
$('#k3volta').onclick=()=>trocar(inicio);$('#k3sair').onclick=()=>op.sair();
// Esc fecha primeiro a ficha da casa; só depois a página fecha o ecrã
ouve(window,'keydown',e=>{if(e.target===pq){if(e.key==='Escape'&&pq.value){e.preventDefault();e.stopPropagation();pq.value='';rs.innerHTML=''}return}const v={ArrowLeft:sel*2,ArrowRight:sel*2+1,ArrowDown:sel>>1}[e.key];if(e.key==='Escape'&&sel){e.preventDefault();e.stopPropagation();fechar()}else if(e.key==='Escape'&&ano!==null){e.preventDefault();e.stopPropagation();tempo(null);tudo()}else if(sel&&v>0&&K[v]){e.preventDefault();escolher(v)}},{capture:true});
const pq=$('#k3q'),rs=$('#k3res'),limpa=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
pq.oninput=()=>{const v=limpa(pq.value.trim());rs.innerHTML=v?(Object.values(P).filter(p=>!p.desc&&K[p.n>>1]&&(' '+limpa(p.completo)).includes(' '+v)).slice(0,6).map(p=>`<button data-c="${p.n>>1}"><b>${esc(p.completo)}</b><small>Casa de ${esc(junto(K[p.n>>1]))}</small></button>`).join('')||'<p>Ninguém com esse nome.</p>'):''};
pq.onkeydown=e=>{if(e.key==='Enter')rs.querySelector('button')?.click();};ouve(rs,'click',()=>{pq.value='';setTimeout(()=>rs.innerHTML='')});
ouve(window,'resize',()=>{medir();if(!sel&&!voo)tudo()});
ouve(cv,'webglcontextlost',e=>{e.preventDefault();op.falhou&&op.falhou()});
(async()=>{await Promise.all([document.fonts.load('560 60px Fraunces','Ação'),document.fonts.load('650 40px Manrope','1900')]).catch(()=>{});if(morto)return;zonear();construir();medir();$('#k3ficha').inert=true;cam.position.set(0,longe()*1.05,.4);ctl.update();rafId=requestAnimationFrame(quadro);
 if(op.mapa&&ZONAS.length)return verMapa(0);
 setTimeout(()=>{if(!morto&&!sel&&!voo&&!dedos){if(cam.aspect<.8)voar(V3(0,0,0),longe()*.6,.74,.3,2200);else mostra(.74,.3,2200)}},calmo?0:600)})();
return{escolher,mapa:verMapa,tempo:a=>{tocar(false);tempo(a)},estado:()=>({ano,toca,sel,modo,zonas:ZONAS.map(z=>[z.nome,z.casas.length,Math.round(z.raio)]),casas:LC.length,q:quadro.n,geo:rd.info.memory}),fechar(){if(morto)return;morto=true;cancelAnimationFrame(rafId);fim.abort();ctl.dispose();limpar();cena.environment.dispose();rd.dispose();rd.forceContextLoss()}}
}
