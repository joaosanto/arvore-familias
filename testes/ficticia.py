"""Família inventada para testes e imagens de demonstração. Nenhum nome, data ou cara é de alguém real: os retratos são desenhados aqui.
   python3 testes/ficticia.py <saida.json>   (precisa de Pillow)"""
import base64, io, json, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageOps
def cara(d, cx, cy, s, r, mulher):
    """cara de frente, muito simples, com as sombras de uma fotografia antiga; s = largura da cara"""
    E = lambda x, y, w, h, c: d.ellipse([cx + (x - w / 2) * s, cy + (y - h / 2) * s, cx + (x + w / 2) * s, cy + (y + h / 2) * s], fill=c)
    cab, pele = r.choice([(38, 38, 38), (62, 62, 62), (120, 120, 120)]), r.randint(188, 214)
    P = lambda k: (int(pele * k),) * 3
    if mulher: E(0, -.02, 1.3, 1.62, cab); E(0, -.86, .5, .42, cab)
    d.rectangle([cx - .2 * s, cy + .5 * s, cx + .2 * s, cy + .95 * s], fill=P(.72))
    E(0, 1.75, 2.3, 1.9, (52, 50, 50) if not mulher else (84, 80, 80)); d.polygon([(cx - .24 * s, cy + .82 * s), (cx + .24 * s, cy + .82 * s), (cx, cy + 1.35 * s)], fill=(222, 222, 222))
    E(0, -.12, 1.12, 1.36, cab); E(0, .06, 1, 1.32, P(1))
    E(-.3, .2, .3, .34, P(1.07)); E(.3, .2, .3, .34, P(1.07)); E(0, -.34, .62, .26, P(1.08))
    for q in (-1, 1): E(q * .23, -.1, .32, .2, P(.52)); E(q * .23, -.07, .2, .1, P(.95)); E(q * .23, -.07, .09, .1, (22, 22, 22)); d.line([cx + q * .1 * s, cy - .2 * s, cx + q * .37 * s, cy - .22 * s], fill=cab, width=max(2, int(.055 * s)))
    E(0, .1, .13, .36, P(1.1)); E(-.07, .27, .07, .05, P(.5)); E(.07, .27, .07, .05, P(.5)); E(0, .45, .36, .1, P(.5)); E(0, .5, .26, .06, P(.75))
    if not mulher and r.random() < .6: E(0, .37, .42, .1, cab)
def foto(w, h, caras, semente, cor=("#1c130b", "#f3e4c8")):
    r = random.Random(semente); im = Image.new("RGB", (w * 2, h * 2), (150, 148, 144)); d = ImageDraw.Draw(im)
    for y in range(h * 2): d.line([0, y, w * 2, y], fill=(int(168 - 60 * y / (h * 2)),) * 3)
    if not caras:  # uma casa: fotografia sem ninguém
        d.rectangle([w * .5, h * .8, w * 1.5, h * 1.7], fill=(214, 212, 206)); d.polygon([(w * .4, h * .8), (w * 1.6, h * .8), (w, h * .35)], fill=(92, 84, 80)); d.rectangle([w * .9, h * 1.2, w * 1.1, h * 1.7], fill=(60, 54, 50))
    for x, y, s, m in caras: cara(d, x * w * 2, y * h * 2, s * w * 2, r, m)
    im = im.filter(ImageFilter.GaussianBlur(2.2)).resize((w, h), Image.LANCZOS).convert("L"); ru = Image.effect_noise((w, h), 14); im = Image.blend(im, ru, .06)
    b = io.BytesIO(); ImageOps.colorize(im, *cor).save(b, "JPEG", quality=84); return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()
P, M = {}, {}
def p(i, nome, ap, sx, n=None, nl="", f=None, fl="", pai=None, mae=None, notas="", ft=None):
    P[i] = dict(id=i, given=nome, surname=ap, sex=sx, birth={"date": n, "place": nl} if n or nl else None, death={"date": f, "place": fl} if f is not None else None, father=pai, mother=mae, spouses=[], notes=notas, photo=ft)
def c(a, b, d="", l="", **k): M["|".join(sorted([a, b]))] = dict(date=d, place=l, **k); P[a]["spouses"].append(b); P[b]["spouses"].append(a)
LV = " Livros paroquiais, Arquivo Inventado (cópias em Registos/Ramo de teste)."
p("ana", "Ana Rita", "Moinho Exemplo", "F", "1984-05-12", "Vila Fictícia", pai="rui", mae="clara", ft=foto(240, 320, [(.5, .4, .42, 1)], 1), notas="Nota privada de uma pessoa viva.")
p("tomas", "Tomás", "Moinho Exemplo", "M", "1987-01-30", "Vila Fictícia", pai="rui", mae="clara")
p("rui", "Rui Manuel", "Exemplo", "M", "1955-09-03", "Vila Fictícia", pai="jose", mae="lurdes", ft=foto(320, 240, [(.74, .36, .2, 0)], 2), notas="Telefone e recados que não são para imprimir.")
p("clara", "Clara", "Serra Moinho", "F", "1958-02-17", "Aldeia de Cima", pai="artur", mae="olinda", ft=foto(320, 214, [(.18, .45, .13, 1), (.4, .38, .13, 0), (.62, .42, .13, 1), (.84, .47, .12, 0)], 3))
p("jose", "José", "Exemplo", "M", "19 mar 1921", "Lugar da Fonte", "2 nov 1998", "Vila Fictícia", "joaquim", "gertrudes", ft=foto(240, 320, [(.3, .24, .3, 0)], 4), notas="Fonte: batismo no Lugar da Fonte, 27 mar 1921, assento 14." + LV + "\n\nFoi moleiro toda a vida. Sabia ler e assinava o nome com uma volta grande no J.\n\nSegundo a filha mais nova, tocava concertina nas festas e nunca aceitou dinheiro por isso.\n\nPor verificar: pode ter trabalhado uns anos em França; falta o passaporte.")
p("lurdes", "Maria de Lurdes", "Ribeira", "F", "1926", "Aldeia de Baixo", "14 jan 2011", "Vila Fictícia", "antonio", None, ft=foto(320, 320, [(.62, .66, .24, 1)], 5), notas="Costureira. A família conta que fez o próprio vestido de noiva com pano de lençol.")
p("artur", "Artur", "Serra", "M", "c. 1919", "Aldeia de Cima", "1983", "Aldeia de Cima", "manuel", "rosa", ft=foto(320, 240, [], 6), notas="Fonte: óbito na Aldeia de Cima, 9 jun 1983, n.º 21. Registo civil inventado.\nPedreiro.")
p("olinda", "Olinda da Conceição", "Moinho", "F", "8 dez 1923", "Aldeia de Cima", "30 abr 2004", "Aldeia de Cima", None, None, notas="Fonte: FamilySearch — https://exemplo.invalid/arvore/123")
for i, n, a, s, b, l, d, dl, f, m, t in [
  ("joaquim", "Joaquim", "Exemplo", "M", "5 out 1888", "Lugar da Fonte", "1951", "Lugar da Fonte", "bento", "luisa", "Fonte: batismo no Lugar da Fonte, 12 out 1888, assento 40." + LV + "\nFonte: casamento no Lugar da Fonte, 7 fev 1914, assento 3." + LV + "\nLavrador. Casou aos 25 anos, na mesma igreja onde foi batizado."),
  ("gertrudes", "Gertrudes de Jesus", "", "F", "1893", "", "", "", None, None, "O apelido muda: num registo é de Jesus, noutro é da Conceição."),
  ("antonio", "António", "Ribeira", "M", "1899", "Aldeia de Baixo", "11 ago 1970", "Aldeia de Baixo", None, "joana", "Por verificar: os pais ligam-se a esta pessoa só pelo nome."),
  ("manuel", "Manuel", "Serra", "M", "", "Aldeia de Cima", "", "", None, None, ""),
  ("rosa", "Rosa", "da Piedade", "F", "2 jul 1890", "Casal Novo", "19 set 1966", "Aldeia de Cima", None, None, "Fonte: batismo no Casal Novo, 6 jul 1890, assento 22." + LV + " Deve ter vivido uns anos em Lisboa."),
  ("bento", "Bento", "Exemplo", "M", "1850", "Lugar da Fonte", "1919", "Lugar da Fonte", None, None, "Morreu na pneumónica. Fonte: óbito no Lugar da Fonte, 3 jan 1919, assento 2." + LV),
  ("luisa", "Luísa", "Maria", "F", "", "", "", "", None, None, "Exposta da roda de uma vila inventada: não se conhecem os pais."),
  ("joana", "Joana", "Ribeira", "F", "c. 1870", "Aldeia de Baixo", "", "", None, None, "")]: p(i, n, a, s, b, l, d, dl, f, m, t)
for k, (n, s, b, d) in enumerate([("Alfredo", "M", "1915", "1990"), ("Beatriz", "F", "1917", "1918"), ("Celeste", "F", "1924", "2015")]): p("irj%d" % k, n, "Exemplo", s, b, "Lugar da Fonte", d, "", "joaquim", "gertrudes")
p("meia", "Emília", "Ribeira", "F", "1931", "Aldeia de Baixo", "2001", "", "antonio", None)
p("html", "Nota", "Perigosa", "M", "1900", "", "1960", "", notas='<img src=x onerror="window.__furo=1"></script><script>window.__furo=2</script>'); P["joana"]["father"] = "html"
c("rui", "clara", "18 jul 1981", "Vila Fictícia"); c("jose", "lurdes", "1950", "Vila Fictícia"); c("artur", "olinda", "26 ago 1948", "Aldeia de Cima"); c("joaquim", "gertrudes", "7 fev 1914", "Lugar da Fonte"); c("manuel", "rosa"); c("bento", "luisa")
json.dump({"people": P, "marriages": M}, open(sys.argv[1], "w"), ensure_ascii=False); print(len(P), "pessoas inventadas")
