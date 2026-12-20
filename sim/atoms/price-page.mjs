#!/usr/bin/env node
/**
 * The Price book as a page (#348): one offline HTML file where a feature is put together from menus and priced, on a phone or a desk.
 *
 *   node sim/atoms/price-page.mjs out.html [prices.json]
 *
 * It carries the prices and price-core.mjs whole, so it says exactly what the command says.
 */
import fs from "node:fs";
import url from "node:url";
import { KINDS } from "./probe.mjs";

const r2 = (n) => Math.round(n * 100) / 100;
const GROUPS = [["Damage", (a) => /damage$|persistent|d6 on every/.test(a) && !a.startsWith("ally")], ["Its own numbers", (a) => /^\+1 (attack|AC|saves|DC)|Speed|reach|reroll|extra action/.test(a)], ["An ally's numbers", (a) => a.startsWith("ally")], ["Protection and healing", (a) => /resist|temporary|healing/.test(a)], ["On an enemy", () => true]];

export function pageOf({ prices, miss = null, generated = "", kinds = KINDS }) {
    // Only what the arithmetic reads: the forms, and each price by level.
    const slim = Object.fromEntries(Object.entries(prices).map(([who, forms]) => [who, Object.fromEntries(Object.entries(forms).map(([name, e]) => [name, { form: e.form, ...(e.full ? { full: { value: r2(e.full.value), margin: r2(e.full.margin), verdict: e.full.verdict, byLevel: Object.fromEntries(Object.entries(e.full.byLevel).map(([l, v]) => [l, v.map(r2)])) } } : {}) }]))]));
    const names = Object.keys(kinds).filter((a) => a !== "nothing" && Object.values(slim).some((forms) => Object.values(forms).some((e) => e.form.atom === a)));
    const placed = new Set();
    const groups = GROUPS.map(([title, test]) => [title, names.filter((a) => !placed.has(a) && test(a) && placed.add(a))]).filter(([, l]) => l.length);
    const core = fs.readFileSync(new URL("./price-core.mjs", import.meta.url), "utf8").replace(/^export /gm, "");
    const data = JSON.stringify({ prices: slim, miss, kinds, groups }).replaceAll("<", "\\u003c");
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The Price book</title>
<style>
:root{--bg:#f6f5f1;--card:#fff;--ink:#1d2230;--soft:#5b6274;--line:#dcdad2;--accent:#2d5a8c;--good:#2f6f4f;--bad:#9b3a2f;color-scheme:light dark}
@media(prefers-color-scheme:dark){:root{--bg:#14171e;--card:#1d212b;--ink:#e9e8e3;--soft:#a3a9b8;--line:#333947;--accent:#8db8e6;--good:#85c9a3;--bad:#e79a8e}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
main{max-width:980px;margin:0 auto;padding:20px 16px 64px}h1{font-size:1.7rem;line-height:1.2;margin:0 0 4px}h2{font-size:1.15rem;margin:36px 0 8px}p{margin:0 0 12px;max-width:68ch}.soft{color:var(--soft)}
label{display:block;font-size:.85rem;color:var(--soft)}select,input,button{font:inherit;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:6px;padding:8px;width:100%;min-height:44px}
button{width:auto;padding:8px 14px;cursor:pointer}button:hover{border-color:var(--accent)}:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.bar{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.effect{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:12px;margin:10px 0}.effect .top{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:end;margin-bottom:10px}
#out{position:sticky;top:0;z-index:2;background:var(--bg);border-bottom:1px solid var(--line);padding:10px 0;margin:8px 0 14px}.big{font-size:2rem;font-weight:650;font-variant-numeric:tabular-nums;line-height:1.1}.big small{font-size:1rem;font-weight:400;color:var(--soft)}
.good{color:var(--good)}.bad{color:var(--bad)}ul{padding-left:20px;margin:6px 0}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}.wide{overflow-x:auto}th,td{padding:7px 8px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}th:first-child,td:first-child{text-align:left;white-space:normal;min-width:130px}th{font-size:.82rem;color:var(--soft);font-weight:500}td.small{color:var(--soft)}
</style></head><body><main>
<h1>The Price book</h1><p class="soft">What a feature's effects are worth, in VORP: points out of 100 over a character with no class features. For scale, spending one action on nothing in round 1 costs a fighter <span id="scale"></span>.${generated ? ` Measured ${generated}.` : ""}</p>
<div id="out" aria-live="polite"></div>
<h2 style="margin-top:8px">The feature</h2>
<div class="bar"><div><label for="level">Level</label><select id="level"></select></div><div><label for="cost">It costs</label><select id="cost"><option value="0">nothing</option><option value="1">1 action</option><option value="2">2 actions</option><option value="3">3 actions</option><option value="reaction">a reaction</option></select></div><div><label for="limit">It is used</label><select id="limit"><option value="once">once a fight</option><option value="other">every other round</option><option value="round">every round</option></select></div></div>
<div id="effects"></div><button id="add" type="button">Add an effect</button>
<h2>Where the points go</h2><div id="parts"></div>
<h2>Every effect by level</h2><p class="soft">Used once a fight on one target for one round, free and automatic. Those marked † are on all the time. A dash is too small to measure at that level: not zero, unknown. Those marked ‡ are not to be quoted: add one above to see why.</p><div class="wide" id="book"></div>
<h2>How to read it</h2><p>The range holds what was measured and how sure it is. Prices come from a plain warrior and a plain caster, so a class that already has a bonus, or whose actions are worth more, gets less out of it. Use it to compare ideas, then try the best one in the Simulator.</p>
</main><script>
${core}
const D=${data};
const $=(id)=>document.getElementById(id),f1=(n)=>(Math.abs(n)<.05?"0.0":n.toFixed(1)).replace("-","\\u2212"),el=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};
for(let l=1;l<=20;l++)$("level").append(el("option",{value:l,textContent:l,selected:l===5}));
const pick=(name,label,opts,id)=>{const s=el("select",{id});s.dataset.k=name;for(const[v,t]of opts)s.append(el("option",{value:v,textContent:t}));return el("div",{},el("label",{htmlFor:id,textContent:label}),s)};
const SAID={size:(v)=>v+" times as large",targets:(v)=>v==="burst"?"a 10-foot burst":v==="emanation"?"a 30-foot emanation":v+" targets",duration:(v)=>v==="fight"?"the whole fight":v+" rounds",via:(v)=>({strike:"on a Strike that hits",save:"on a failed save",check:"on a skill check"})[v],every:(v)=>v==="other"?"every other round":"every round"};
const told=(name)=>{const[a,...r]=name.split(";");return[a,...r.map((x)=>{const[k,v]=x.split("=");return SAID[k]?.(v)??x})].join(", ")};
let n=0;
function add(atom){const i=n++,box=el("div",{className:"effect"}),a=el("select",{id:"a"+i});a.dataset.k="atom";for(const[t,l]of D.groups){const g=el("optgroup",{label:t});for(const x of l)g.append(el("option",{value:x,textContent:x.replace(/^ally /,"ally's "),selected:x===atom}));a.append(g)}
const x=el("button",{type:"button",textContent:"Remove"});x.onclick=()=>{box.remove();show()};
const more=el("div",{className:"bar"},pick("size","How large",[[1,"as it is"],[2,"twice"],[3,"three times"]],"s"+i),pick("targets","On",[[1,"one"],[2,"two"],[3,"three"],["burst","a 10-foot burst"],["emanation","a 30-foot emanation"]],"t"+i),pick("duration","Lasts",[[1,"1 round"],[2,"2 rounds"],[3,"3 rounds"],["fight","the whole fight"]],"d"+i),pick("via","Lands",[["auto","always"],["strike","on a Strike that hits"],["save","on a failed save"],["check","on a skill check"]],"v"+i));
box.append(el("div",{className:"top"},el("div",{},el("label",{htmlFor:"a"+i,textContent:"Effect"}),a),x),more);$("effects").append(box);show()}
const num=(v)=>Number.isFinite(Number(v))?Number(v):v;
function feature(){return{name:"it",cost:num($("cost").value),limit:$("limit").value,atoms:[...document.querySelectorAll(".effect")].map((b)=>{const o=Object.fromEntries([...b.querySelectorAll("select")].map((s)=>[s.dataset.k,num(s.value)]));const on=D.kinds[o.atom].on;for(const s of b.querySelectorAll("select")){const k=s.dataset.k,off=(k==="via"&&on!=="foe")||(k==="targets"&&["always","self","reroll"].includes(on))||(k==="duration"&&!["foe","ally"].includes(on));s.disabled=off;if(off)delete o[k]}return o})}}
function show(){const f=feature(),p=priceOf(f,{level:num($("level").value),prices:D.prices,kinds:D.kinds,miss:D.miss}),o=$("out");o.replaceChildren();
if(!f.atoms.length){o.append(el("p",{textContent:"Add an effect to price it."}));$("parts").replaceChildren();return}
const v=p.perFight;o.append(el("div",{className:"big "+(v>=.5?"good":v<=-.5?"bad":""),textContent:(v>0?"+":"")+f1(v)+" "},el("small",{textContent:"VORP, between "+f1(p.low)+" and "+f1(p.high)})));
if(v<0)o.append(el("div",{textContent:"A bad deal as used. If nobody has to use it, it costs its class nothing."}));
const u=el("ul");for(const x of p.parts)u.append(el("li",{textContent:(x.value>0?"+":"")+f1(x.value)+" \\u00b1"+f1(x.margin)+": "+told(x.atom)}));if(p.tax)u.append(el("li",{textContent:"\\u2212"+f1(p.tax)+": its cost, "+p.uses+(p.uses>1?" times":" time")+" a fight"}));
const w=el("ul",{className:"soft"});for(const x of[...new Set(p.warnings)])w.append(el("li",{textContent:x}));$("parts").replaceChildren(u,...(p.warnings.length?[el("p",{className:"soft",textContent:"What to keep in mind:"}),w]:[]))}
const tax=D.prices.fighter?.["nothing;cost=1"]?.full;$("scale").textContent=tax?f1(-tax.value)+" \\u00b1"+f1(tax.margin):"a few points";
{const levels=[...new Set(Object.values(D.prices).flatMap((x)=>Object.values(x).flatMap((e)=>Object.keys(e.full?.byLevel??{}))))].map(Number).sort((a,b)=>a-b),t=el("table"),h=el("tr",{},el("th",{textContent:"Effect"}),el("th",{textContent:"All levels"}),...levels.map((l)=>el("th",{textContent:"Level "+l})));t.append(el("thead",{},h));const b=el("tbody");
const rows=D.groups.flatMap(([,l])=>l).map((a)=>[a,(D.prices.warrior?.[a]??D.prices.caster?.[a])?.full]).filter(([,p])=>p).sort((a,b)=>b[1].value-a[1].value);
for(const[a,p]of rows){const cell=(v,m)=>{const ok=verdictOf(v,m)==="measured";return el("td",{className:ok?"":"small",textContent:ok?f1(v):"\\u2013"})};b.append(el("tr",{},el("td",{textContent:a+(D.kinds[a].on==="always"?" \\u2020":"")+(DOUBTS[a]?" \\u2021":"")}),el("td",{className:p.verdict==="measured"?"":"small",textContent:p.verdict==="measured"?f1(p.value)+" \\u00b1"+f1(p.margin):"under "+f1(Math.max(SMALLEST,p.margin))}),...levels.map((l)=>p.byLevel[l]?cell(...p.byLevel[l]):el("td",{className:"small",textContent:"\\u2013"}))))}
t.append(b);$("book").append(t)}
$("add").onclick=()=>add(D.groups[0][1][0]);document.addEventListener("change",show);add(D.groups.at(-1)[1].find((a)=>a==="frightened 1")??D.groups.at(-1)[1][0]);
</script></body></html>
`;
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    const [out, from = url.fileURLToPath(new URL("../data/prices.json", import.meta.url))] = process.argv.slice(2);
    fs.writeFileSync(out, pageOf(JSON.parse(fs.readFileSync(from, "utf8"))));
    console.log(`wrote ${out}`);
}
