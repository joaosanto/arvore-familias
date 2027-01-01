"""Servidor de testes, só neste computador. Serve a app com os mesmos cabeçalhos do vercel.json.
  /        modo local, com testes/dados/arvore.json (cópia dos dados, fora do git)
  /online  modo online com uma base de dados a fingir (nada sai deste computador)
"""
import json, os
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda f: open(os.path.join(R, f), encoding="utf-8").read()
# noutra cópia do projeto: ARVORE_DADOS aponta para o arvore.json original (não se copia) e ARVORE_PORTA evita choques
DADOS = os.environ.get("ARVORE_DADOS") or os.path.join(R, "testes/dados/arvore.json")
# ARVORE_EU: ficha de quem está a ver, no modo local
EU = '"me":%s,' % json.dumps(os.environ["ARVORE_EU"]) if os.environ.get("ARVORE_EU") else ""
PORTA = int(os.environ.get("ARVORE_PORTA", "4179"))
MOCK = r"""
(()=>{const D=JSON.parse(document.getElementById('dados').textContent),cp=x=>JSON.parse(JSON.stringify(x));
const old=cp(D),ids=Object.keys(old.people);const gone=ids[ids.length-1];
const db=window.__db={tree:[{id:1,data:cp(D),rev:1}],photos:[],members:[{email:'teste@exemplo.pt',role:window.__role||'admin',name:'Teste'}],guest_links:[],user_views:[],
 tree_history:[{id:1,rev:0,saved_at:'2026-10-01T10:00:00Z',saved_by:'teste@exemplo.pt',data:old}],photos_history:[]};
class Q{constructor(t){this.t=t;this.op='select';this.f=[]}
 select(){return this}eq(k,v){this.f.push(r=>r[k]===v);return this}in(k,v){this.f.push(r=>v.includes(r[k]));return this}
 order(k,o){this.o=[k,o&&o.ascending!==false];return this}limit(n){this.n=n;return this}maybeSingle(){this.one=1;return this}
 upsert(d){this.op='upsert';this.d=d;return this}insert(d){this.op='insert';this.d=d;return this}update(d){this.op='update';this.d=d;return this}delete(){this.op='delete';return this}
 run(){let T=db[this.t];if(!T)return{data:null,error:{message:'tabela '+this.t}};const m=T.filter(r=>this.f.every(f=>f(r)));
  if(this.op==='upsert')[].concat(this.d).forEach(d=>{const k=this.t==='photos'?'person_id':'email',e=T.find(r=>r[k]===d[k]);if(e){if(this.t==='photos')db.photos_history.push({id:Date.now(),person_id:e.person_id,data:e.data});Object.assign(e,d)}else T.push(cp(d))});
  if(this.op==='insert')[].concat(this.d).forEach(d=>T.push(Object.assign({token:'tok'+T.length,created_at:new Date().toISOString()},d)));
  if(this.op==='update')m.forEach(r=>Object.assign(r,this.d));
  if(this.op==='delete'){if(this.t==='photos')m.forEach(r=>db.photos_history.push({id:Date.now(),person_id:r.person_id,data:r.data}));db[this.t]=T.filter(r=>!m.includes(r))}
  let r=cp(m);if(this.o)r.sort((a,b)=>(a[this.o[0]]>b[this.o[0]]?1:-1)*(this.o[1]?1:-1));if(this.n)r=r.slice(0,this.n);return{data:this.one?(r[0]||null):r,error:null}}
 then(a,b){return new Promise(r=>setTimeout(()=>r(this.run()),30)).then(a,b)}}
const s={user:{email:'teste@exemplo.pt'}};
window.supabase={createClient:()=>({from:t=>new Q(t),rpc:async(n,p)=>{const Q0=window.__enq=window.__enq||{};if(n==='photo_frames_get')return{data:cp(Q0),error:null};if(n==='photo_frame_save'){Q0[p.p_person]={h:p.p_foto,x:p.p_x,y:p.p_y,z:p.p_z,r:p.p_r};return{data:true,error:null}}const t=db.tree[0];if(n==='tree_sync'){const g=p.p_have||{},R=cp(t.data),B=R.people,F={};delete R.people;if(g.rev===t.rev)return{data:{rev:t.rev,hl:false,p:{},pg:[]},error:null};
  Object.keys(B).forEach(k=>{const r=db.photos.find(x=>x.person_id===k),f=r?r.data:B[k].photo;delete B[k].photo;if(f)F[k]={h:String(t.rev),d:f}});
  return{data:{rev:t.rev,hl:false,b:{x:{h:String(t.rev),d:B}},bg:[],r:{h:String(t.rev),d:R},n:Object.keys(B).length,p:F,pg:Object.keys(g.p||{}).filter(k=>!F[k])},error:null}}
  if(n!=='save_tree')return{data:null,error:{message:n,code:'PGRST202'}};if(t.rev!==p.p_old_rev)return{data:-1,error:null};
  db.tree_history.push({id:db.tree_history.length+1,rev:t.rev,saved_at:new Date().toISOString(),saved_by:s.user.email,data:t.data});t.data=cp(p.p_data);t.rev=p.p_new_rev;return{data:t.rev,error:null}},
 channel:()=>({on(){return this},subscribe(){return this}}),removeChannel(){},
 auth:{getSession:async()=>({data:{session:s}}),onAuthStateChange(){},signOut:async()=>({})}})}})();
"""
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        p = self.path.split("?")[0]
        if p in ("/icone.svg", "/icone-180.png"):
            b = open(os.path.join(R, p[1:]), "rb").read(); t = "image/svg+xml" if p.endswith("svg") else "image/png"
        elif p == "/musica.mp3" and os.path.exists(os.path.join(R, "musica.mp3")):
            b = open(os.path.join(R, "musica.mp3"), "rb").read(); t = "audio/mpeg"
        elif p in ("/rostos.js", "/ceu.js", "/casas.js"):
            b = rd(p[1:]).encode(); t = "text/javascript; charset=utf-8"
        elif p in ("/", "/online", "/leitor"):
            h = rd("index.html"); d = open(DADOS, encoding="utf-8").read().replace("</", "<\\/")
            i = h.index('<script id="online-config">'); j = h.index("</script>", i) + 9
            if p == "/":
                # vai no bloco «seed», como no ficheiro descarregado: a árvore já não cabe no localStorage (limite de cerca de 5 MB)
                x = '<script id="online-config"></script>'; k = '<script id="seed" type="application/json">'
                assert h.count(k + "{}") == 1; h = h.replace(k + "{}", k + '{"rev":1,' + EU + d.lstrip()[1:])
            else:
                x = h[i:j] + '<script id="dados" type="application/json">%s</script><script>window.ARVORE_ONLINE=window.ARVORE_ONLINE||{url:"http://localhost",key:"teste"};window.__role="%s";%s</script>' % (d, "viewer" if p == "/leitor" else "admin", MOCK)
            b = (h[:i] + x + h[j:]).encode(); t = "text/html; charset=utf-8"
        else:
            self.send_error(404); return
        self.send_response(200); self.send_header("Content-Type", t); self.send_header("Content-Length", str(len(b)))
        for x in json.loads(rd("vercel.json"))["headers"][0]["headers"]: self.send_header(x["key"], x["value"])
        self.end_headers(); self.wfile.write(b)
ThreadingHTTPServer(("127.0.0.1", PORTA), H).serve_forever()
