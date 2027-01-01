// Prova do desenho com muitas pessoas. Abrir /online no servidor de testes e correr isto na consola do browser.
// Centra a árvore em 200 pessoas ao acaso; cada «+N» tem de abrir exatamente N pessoas e cada «−» tem de fechar alguém.
(async()=>{const r={casos:0,maisLentoMs:0,maisCartoes:0,erros:[]},ids=Object.keys(S.people),antes=S.focus;let s=7;const ao=n=>(s=(s*16807)%2147483647)%n;
  const cartoes=()=>new Set([...treeEl.querySelectorAll(".card")].map(c=>c.dataset.id));S.activeView=null;S.gens=0;view="all";
  while(r.casos<200){S.focus=ids[ao(ids.length)];const t=performance.now();renderTree();r.maisLentoMs=Math.max(r.maisLentoMs,Math.round(performance.now()-t));r.casos++;
    const c=cartoes();r.maisCartoes=Math.max(r.maisCartoes,c.size);if(!c.has(S.focus))r.erros.push("falta a pessoa central");
    const mais=[...treeEl.querySelectorAll(".tg.closed")];if(mais.length){const b=mais[ao(mais.length)],n=+b.textContent.slice(1),f=S.focus;b.click();const d=cartoes();if(S.focus===f&&d.size-c.size!==n)r.erros.push("+"+n+" abriu "+(d.size-c.size))}
    const menos=[...treeEl.querySelectorAll(".tg:not(.closed)")];if(menos.length){const n=cartoes().size;menos[ao(menos.length)].click();if(cartoes().size>=n)r.erros.push("− não fechou")}
    if(r.casos%5===0)await new Promise(z=>setTimeout(z))}
  S.focus=antes;render();console.log(JSON.stringify(r))})();
