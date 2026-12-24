// Aufruf: npm ci && npm run build
// Baut aus den lesbaren Quelldateien eine minifizierte Fassung:
// 1) CSS-Template-Strings mit Lightning CSS zusammenfassen/minifizieren
// 2) JavaScript mit Terser minifizieren
const fs=require('fs');const path=require('path');
const {transform}=require('lightningcss');
const {minify}=require('terser');
const [,, src, out]=process.argv;
let code=fs.readFileSync(src,'utf8');
let saved=0;
// Klassen, die im JavaScript nirgends mehr vorkommen (Reste älterer Versionen).
// Dynamisch gebildete Klassen (panel--x, wash-button--x, wx-theme-x, mode-x) bleiben erhalten.
const jsOnly=code.replace(/\n  const ([A-Z_]+) = `([\s\S]*?)`;/g,'');
const dynamic=/^(panel--|wash-button--|wx-theme-|mode-)/;
const isDead=c=>!dynamic.test(c)&&!jsOnly.includes(c);
const deadSelector=sel=>sel.some(part=>part.type==='class'&&isDead(part.name));
let removed=0;
const visitor={Rule:{style(rule){const sels=rule.value.selectors;if(sels.length&&sels.every(deadSelector)){removed++;return [];}const keep=sels.filter(x=>!deadSelector(x));if(keep.length!==sels.length){rule.value.selectors=keep;return rule;}}}};
code=code.replace(/(\n  const ([A-Z_]+) = `)([\s\S]*?)(`;)/g,(m,head,name,css,tail)=>{
  if(css.includes('${'))throw Error(name+' enthält Platzhalter');
  const res=transform({filename:name+'.css',code:Buffer.from(css),minify:true,errorRecovery:false,visitor});
  for(const w of res.warnings)console.warn(name,w.message);
  let min=res.code.toString();
  if(min.includes('`')||min.includes('\\'))min=min.replace(/\\/g,'\\\\').replace(/`/g,'\\`');
  saved+=css.length-min.length;console.log(`${name}: ${removed} ungenutzte Regeln entfernt, ${css.length} -> ${min.length} Zeichen`);
  removed=0;return head+min+tail;
});
(async()=>{
  const header=(code.match(/^\/\*\*[\s\S]*?\*\//)||[''])[0];
  const r=await minify(code,{ecma:2020,compress:{passes:2},mangle:true,format:{comments:false,preamble:header.split('\n').slice(0,3).join('\n')+'\n * Minifizierte Fassung, erzeugt aus '+path.basename(src)+'. Änderungen bitte in der Quelldatei vornehmen.\n */'}});
  fs.writeFileSync(out,r.code+'\n');
  console.log(`${path.basename(src)}: ${fs.statSync(src).size} -> ${fs.statSync(out).size} Bytes`);
})();
