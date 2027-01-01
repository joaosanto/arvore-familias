import * as T from 'three';
const PI=Math.PI,pol=(r,a,y=0)=>new T.Vector3(Math.sin(a)*r,y,-Math.cos(a)*r),W=.05;
export const C=h=>new T.Color(h);
export class Malha{constructor(){this.p=[];this.n=[];this.c=[];this.u=[]}
 quad(a,b,c,d,h,cor){const nn=new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(c,a)).normalize();let v=[a,b,c,a,c,d];if(nn.dot(h)<0){nn.negate();v=[a,c,b,a,d,c]}
  for(const q of v){this.p.push(q.x,q.y,q.z);this.n.push(nn.x,nn.y,nn.z);this.c.push(cor.r,cor.g,cor.b);this.u.push(q.x,q.z)}}
 arco(r0,r1,a0,a1,y0,y1,cor,topo=cor){const s=Math.max(1,Math.ceil((a1-a0)/.035)),up=new T.Vector3(0,1,0);
  for(let i=0;i<s;i++){const a=a0+(a1-a0)*i/s,b=a0+(a1-a0)*(i+1)/s,m=pol(1,(a+b)/2);
   this.quad(pol(r1,a,y0),pol(r1,b,y0),pol(r1,b,y1),pol(r1,a,y1),m,cor);
   if(r0>0)this.quad(pol(r0,a,y0),pol(r0,b,y0),pol(r0,b,y1),pol(r0,a,y1),m.clone().negate(),cor);
   this.quad(pol(r0,a,y1),pol(r0,b,y1),pol(r1,b,y1),pol(r1,a,y1),up,topo)}
  for(const[a,s2]of[[a0,-1],[a1,1]])this.quad(pol(r0,a,y0),pol(r1,a,y0),pol(r1,a,y1),pol(r0,a,y1),pol(1,a+s2*PI/2),cor)}
 raio(a,r0,r1,y0,y1,cor,topo){const t=pol(W,a+PI/2),A=pol(r0,a),B=pol(r1,a),q=(v,s,y)=>v.clone().addScaledVector(t,s).setY(y);
  for(const s of[-1,1])this.quad(q(A,s,y0),q(B,s,y0),q(B,s,y1),q(A,s,y1),t.clone().multiplyScalar(s),cor);
  this.quad(q(A,-1,y1),q(B,-1,y1),q(B,1,y1),q(A,1,y1),new T.Vector3(0,1,0),topo)}
 junta(geo,m,cor){const g=(geo.index?geo.toNonIndexed():geo.clone()).applyMatrix4(m),p=g.attributes.position.array,n=g.attributes.normal.array;
  for(let i=0;i<p.length;i++){this.p.push(p[i]);this.n.push(n[i])}for(let i=0;i<p.length;i+=3){this.c.push(cor.r,cor.g,cor.b);this.u.push(p[i],p[i+2])}}
 geo(){const g=new T.BufferGeometry(),f=(k,a,s)=>g.setAttribute(k,new T.Float32BufferAttribute(a,s));f('position',this.p,3);f('normal',this.n,3);f('color',this.c,3);f('uv',this.u,2);return g}}

const MAD=C('#7a4d2b'),MADC=C('#b98a58'),LAT=C('#c9a66b');
const cx=(w,h,d)=>new T.BoxGeometry(w,h,d),ci=(a,b,h,s=20)=>new T.CylinderGeometry(a,b,h,s),es=r=>new T.SphereGeometry(r,18,12);
const TIN=['#a94f3a','#3f6d7d','#c59a3f','#5d7f57','#7b5a86','#d8c7a6'].map(C);
export const OBJ={
 forno(p){p(cx(1,.6,.7),0,.3,0,C('#b0603f'));p(cx(1.08,.07,.78),0,.63,0,C('#d9cbb3'));p(ci(.2,.2,.05,20),0,.3,-.35,C('#1c120c'),PI/2);p(ci(.13,.13,.03,16),0,.27,-.38,C('#ff9a3c'),PI/2);p(cx(.26,.75,.26),.25,1,.12,C('#a3563a'));for(let i=0;i<3;i++)p(es(.09),-.35+i*.19,.71,-.12,C('#d79a4e'))},
 bancada(p){p(cx(1.3,.08,.5),0,.5,0,MADC);for(const x of[-.55,.55])for(const z of[-.18,.18])p(cx(.08,.48,.08),x,.24,z,MAD);p(cx(.5,.06,.12),-.25,.57,.05,C('#dcb27a'));p(cx(.16,.12,.1),.35,.6,-.05,C('#5b5f63'));p(cx(1.1,.05,.35),0,.2,0,MAD)},
 costura(p){p(cx(1,.06,.46),0,.5,0,MADC);for(const x of[-.42,.42])p(cx(.05,.48,.36),x,.24,0,C('#2b2826'));p(cx(.4,.05,.16),.05,.55,0,C('#1f1d1c'));p(cx(.07,.22,.1),.2,.66,0,C('#1f1d1c'));p(cx(.36,.07,.1),.05,.76,0,C('#1f1d1c'));p(cx(.35,.02,.46),-.3,.54,0,TIN[0]);p(ci(.13,.16,.42),.85,.62,0,C('#d9c4a0'));p(ci(.02,.02,.42,8),.85,.22,0,MAD);p(ci(.15,.15,.03),.85,.02,0,MAD)},
 barco(p){const s=new T.Shape();s.moveTo(-.9,0);s.quadraticCurveTo(-.3,.36,.5,.28);s.lineTo(.62,0);s.lineTo(.5,-.28);s.quadraticCurveTo(-.3,-.36,-.9,0);const g=new T.ExtrudeGeometry(s,{depth:.22,bevelEnabled:false});p(g,0,.32,0,TIN[1],PI/2);const g2=new T.ExtrudeGeometry(s,{depth:.03,bevelEnabled:false});p(g2,0,.35,0,C('#efe2c6'),PI/2);p(cx(.1,.04,.5),.1,.37,0,MAD);p(cx(.1,.04,.5),-.3,.37,0,MAD);p(ci(.02,.025,.8,8),-.1,.72,0,MAD);p(cx(.5,.45,.012),.17,.82,0,C('#f2e8d5'));p(cx(1.2,.08,.1),-.1,.05,0,MAD)},
 secretaria(p){p(cx(1.1,.06,.5),0,.5,0,MAD);p(cx(.3,.47,.44),.38,.24,0,C('#69401f'));p(cx(.05,.47,.44),-.5,.24,0,MAD);p(cx(.28,.05,.2),-.2,.555,0,TIN[0]);p(cx(.25,.05,.18),-.19,.605,0,TIN[2]);p(ci(.02,.02,.24,8),.36,.65,.08,LAT);p(ci(.06,.12,.12),.36,.8,.08,C('#ffdf9a'));p(cx(.36,.06,.34),0,.3,-.5,MADC);p(cx(.36,.36,.05),0,.48,-.66,MADC);p(cx(.05,.28,.3),-.14,.14,-.5,MADC);p(cx(.05,.28,.3),.14,.14,-.5,MADC)},
 piano(p){p(cx(1.15,.8,.32),0,.4,.1,C('#241812'));p(cx(1.15,.07,.26),0,.46,-.17,C('#241812'));p(cx(1,.025,.15),0,.505,-.2,C('#f6efe0'));for(let i=0;i<10;i++)if(i%7!=2&&i%7!=6)p(cx(.035,.03,.09),-.43+i*.096,.525,-.165,C('#111'));p(cx(.45,.07,.25),0,.32,-.55,TIN[0]);p(cx(.38,.3,.2),0,.15,-.55,C('#241812'));p(cx(.3,.2,.02),0,.9,.0,C('#f2e8d5'),-.2)},
 horta(p){p(cx(1.3,.2,.6),0,.1,0,MADC);p(cx(1.2,.03,.5),0,.21,0,C('#3b2717'));for(let i=0;i<4;i++)for(const z of[-.12,.12])p(es(.1),-.45+i*.3,.29,z,i%2?C('#5f8a45'):C('#86a94f'));p(ci(.05,.07,.6,8),.95,.3,.1,MAD);p(es(.32),.95,.8,.1,C('#4f7a41'));p(es(.22),1.08,1,.0,C('#5f8a45'))},
 estante(p){p(cx(1.3,.85,.05),0,.43,.14,MAD);for(const x of[-.65,.65])p(cx(.05,.85,.3),x,.43,0,MAD);for(let j=0;j<4;j++)p(cx(1.3,.04,.3),0,.03+j*.27,0,MAD);for(let j=0;j<3;j++)for(let i=0;i<11;i++)p(cx(.075,.17+((i*7+j*3)%4)*.015,.18),-.55+i*.108,.15+j*.27,-.02,TIN[(i*5+j*2)%6])},
 barro(p){p(ci(.3,.3,.06,24),0,.42,0,C('#6d6259'));p(ci(.06,.1,.4),0,.2,0,MAD);p(ci(.13,.08,.2),0,.55,0,C('#bd6f48'));p(cx(.9,.05,.3),.2,.3,.45,MADC);for(const x of[-.2,.6])p(cx(.05,.3,.26),x,.15,.45,MAD);[-.12,.12,.36,.55].forEach((x,i)=>{p(ci(.07+i%2*.03,.05,.16),x,.41,.45,C(['#c67a50','#a85c3a','#d9a67a','#8f4c32'][i]));})},
 relogio(p){p(cx(.36,1,.24),-.4,.5,.1,C('#5a3318'));p(cx(.44,.3,.3),-.4,1.1,.1,C('#6b3f20'));p(ci(.12,.12,.03,24),-.4,1.1,-.06,C('#f6efe0'),PI/2);p(cx(.015,.09,.01),-.4,1.13,-.08,C('#111'));p(ci(.05,.05,.02,16),-.4,.55,-.03,LAT,PI/2);p(ci(.32,.32,.05,24),.4,.45,0,MADC);p(ci(.04,.12,.44),.4,.22,0,MAD);p(ci(.08,.08,.03),.35,.49,.05,LAT);p(cx(.2,.02,.14),.5,.485,-.1,C('#f2e8d5'))},
 mala(p){p(cx(.95,.6,.32),0,.32,0,MAD);p(cx(.97,.05,.34),0,.36,0,C('#f2e8d5'));for(const x of[-.27,.27])p(cx(.06,.62,.34),x,.32,0,C('#3a2415'));p(cx(.3,.05,.05),0,.71,0,C('#3a2415'));for(const x of[-.13,.13])p(cx(.04,.1,.05),x,.66,0,C('#3a2415'))},
 bicicleta(p){const a=(r)=>new T.TorusGeometry(r,.028,8,36),k=C('#2a2320');for(const x of[-.5,.5]){p(a(.34),x,.37,0,k);p(cx(.012,.66,.012),x,.37,0,C('#d8c7a6'));p(cx(.66,.012,.012),x,.37,0,C('#d8c7a6'))}
  const b=(x0,y0,x1,y1)=>{const g=ci(.022,.022,Math.hypot(x1-x0,y1-y0),8);g.rotateZ(Math.atan2(y1-y0,x1-x0)-PI/2);p(g,(x0+x1)/2,(y0+y1)/2,0,MADC)};b(-.5,.37,-.05,.37);b(-.05,.37,-.2,.78);b(-.5,.37,-.17,.7);b(-.17,.7,.36,.74);b(-.05,.37,.36,.74);b(.5,.37,.33,.9);p(cx(.26,.06,.12),-.22,.82,0,k);p(cx(.05,.04,.46),.33,.92,0,k)},
 cadeira(p){for(const x of[-.24,.24])for(const z of[-.24,.24])p(cx(.055,.44,.055),x,.22,z,MAD);p(cx(.58,.07,.58),0,.46,0,MADC);for(const x of[-.24,.24])p(cx(.055,.62,.055),x,.8,.25,MAD);for(const y of[.72,.88,1.04])p(cx(.5,.08,.035),0,y,.25,MADC)},
 // ofícios que aparecem nas fichas
 enxada(p){p(ci(.022,.026,1.25,8),-.25,.62,.08,MADC,.16);p(cx(.24,.03,.2),-.25,.06,-.1,C('#4b4f52'),.35);p(ci(.3,.22,.3,20),.35,.15,0,C('#b98a58'));p(ci(.31,.31,.04,20),.35,.31,0,C('#8a6238'));for(let i=0;i<5;i++)p(es(.1),.35+Math.cos(i*1.26)*.15,.36,Math.sin(i*1.26)*.15,C('#86a94f'))},
 serra(p){for(const x of[-.4,.4])for(const s of[-1,1])p(cx(.06,.72,.06),x,.3,s*.02,MAD,s*.6);p(ci(.15,.15,1.3,20).rotateZ(PI/2),0,.62,0,MADC);for(const x of[-.655,.655])p(ci(.12,.12,.01,20).rotateZ(PI/2),x,.62,0,C('#e3c9a0'));p(cx(.02,.16,.95),.12,.84,0,C('#9aa0a3'));for(const z of[-.5,.5])p(cx(.05,.24,.05),.12,.9,z,MAD)},
 mo(p){p(ci(.44,.46,.22,32),-.2,.13,0,C('#8d877c'));p(ci(.42,.42,.18,32),-.2,.34,0,C('#b0a99c'));p(ci(.08,.08,.02,16),-.2,.44,0,C('#2b2622'));p(ci(.02,.02,.26,8),.1,.55,0,MAD);for(const[x,z]of[[.55,.1],[.6,-.32]]){p(ci(.15,.19,.44,16),x,.22,z,C('#e2d3b4'));p(ci(.05,.14,.1,16),x,.48,z,C('#d3c19c'))}},
 sapatos(p){p(cx(1.05,.07,.5),0,.44,0,MADC);for(const x of[-.44,.44])for(const z of[-.18,.18])p(cx(.06,.42,.06),x,.21,z,MAD);for(const x of[-.3,-.08]){p(cx(.13,.07,.3),x,.51,-.02,C('#2b1d14'));p(cx(.12,.22,.13),x,.62,.07,C('#3d2718'))}p(ci(.02,.02,.26,8).rotateZ(PI/2),.25,.5,.05,MAD);p(cx(.08,.08,.15),.38,.51,.05,C('#5b5f63'))},
 bigorna(p){p(ci(.27,.3,.42,20),-.1,.21,0,MAD);p(cx(.28,.12,.22),-.1,.48,0,C('#3b3f42'));p(cx(.6,.13,.24),-.1,.6,0,C('#4b4f52'));p(new T.ConeGeometry(.1,.3,16).rotateZ(PI/2),-.54,.61,0,C('#4b4f52'));p(ci(.02,.02,.4,8).rotateZ(PI/2),.1,.7,.02,MADC);p(cx(.09,.1,.18),.28,.71,.02,C('#2f3335'))},
 pano(p){p(cx(1.2,.06,.55),0,.5,0,MADC);for(const x of[-.52,.52])for(const z of[-.2,.2])p(cx(.06,.48,.06),x,.24,z,MAD);p(cx(.62,.03,.57),-.2,.545,0,C('#d8c7a6'));p(cx(.62,.34,.02),-.2,.37,-.285,C('#d8c7a6'));p(ci(.06,.06,.12,12),.3,.59,.1,TIN[1]);p(ci(.06,.06,.12,12),.44,.59,.02,TIN[0]);for(const s of[-1,1])p(cx(.3,.015,.03).rotateY(s*.25),.32,.54,-.12,C('#5b5f63'))},
 pedra(p){for(const[x,y,z]of[[-.35,.13,0],[.1,.13,.05],[-.12,.39,.02]])p(cx(.42,.24,.32),x,y,z,C('#b7afa1'));p(ci(.02,.02,.42,8),.52,.3,0,MADC,.3);p(cx(.2,.13,.13),.52,.52,.07,C('#5b5f63'))},
 tear(p){for(const x of[-.5,.5]){for(const z of[-.3,.3])p(cx(.06,.95,.06),x,.48,z,MAD);p(cx(.06,.06,.66),x,.93,0,MAD);p(cx(.06,.06,.66),x,.4,0,MAD)}for(const z of[-.3,.3])p(ci(.05,.05,1,14).rotateZ(PI/2),0,.5,z,MADC);p(cx(.8,.015,.58),0,.53,0,C('#efe2c6'));p(cx(.8,.02,.2),0,.535,-.18,TIN[0]);p(cx(.86,.3,.03),0,.68,.05,MADC)},
};
