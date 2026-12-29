/* Carnet Tractions — tout est enregistré sur l'appareil (localStorage), rien n'est envoyé. */
"use strict";
const KEY = "carnet-tractions";
const EX = { pu:"tractions", mu:"tractions prise muscle-up", di:"dips", po:"pompes", db:"dips sur barre",
  iso_haut:"tête au-dessus", iso_bas:"tête en dessous", iso_bras:"suspendu bras tendus" };
/* Deux exercices d'abdos, 3 séries par séance. Objectif atteint sur les 3 séries => on monte d'un cran. */
const ABS = {
  releves: { titre:"Relevés suspendu", u:"", pas:1, repos:75, niveaux:[
    { nom:"Relevés de genoux suspendu", de:8, a:15, aide:"Monte les genoux au-dessus des hanches, redescends lentement, sans balancer." },
    { nom:"Relevés de jambes tendues", de:6, a:12, aide:"Jambes tendues jusqu’à l’horizontale, descente contrôlée." },
    { nom:"Pointes de pieds à la barre", de:3, a:10, aide:"Pieds jusqu’à la barre, sans élan." } ] },
  gainage: { titre:"Gainage", u:"s", pas:5, repos:60, niveaux:[
    { nom:"Planche sur les avant-bras", de:30, a:60, aide:"Bassin rentré, fessiers serrés, dos plat." },
    { nom:"Gainage creux (hollow hold)", de:20, a:45, aide:"Sur le dos, bas du dos collé au sol, bras et jambes décollés." },
    { nom:"Planche, bras loin devant", de:20, a:60, aide:"Comme la planche, coudes avancés devant les épaules." } ] }
};
const AK = Object.keys(ABS), NS = 3;
const MAXI = { pu:["Tractions",""], di:["Dips",""], po:["Pompes",""], releves:["Relevés de genoux",""], gainage:["Planche","s"] };
const neuf = () => ({ v:1, programme:null, cycle:1, sel:"1-1", logs:{}, tests:[], prefs:{ repos:90, son:true } });

let D = neuf(), vue = "seances", graphe = "pu", minuteur = null, wake = null, audio = null;
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) D = { ...neuf(), ...s }; } catch (e) {}
let alerteStock = false;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(D)); }
  catch (e) { if (!alerteStock) { alerteStock = true; toast("Enregistrement impossible sur cet appareil"); } }
}
const $ = s => document.querySelector(s);
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const jour = t => new Date(t).toLocaleDateString("fr-BE", { day:"numeric", month:"short" });
const isoJour = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2600); }

/* ---------- Séances ---------- */
const cle = (sel = D.sel, c = D.cycle) => `${c}-${sel}`;
const blocsProg = sel => { const [w, s] = sel.split("-"); return D.programme?.semaines?.[w - 1]?.[s - 1]?.blocs || []; };
const log = k => D.logs[k] || { vals:{}, extra:{} };
function ouvrir(k) { return D.logs[k] ||= { debut:Date.now(), vals:{}, extra:{}, abs:{} }; }

/* Rejoue l'historique pour connaître l'objectif d'abdos au moment d'une séance. */
function objectif(ex, k) {
  const fige = D.logs[k]?.abs?.[ex]; if (fige) return fige;
  const borne = D.logs[k]?.debut ?? Infinity;
  let o = { niv:0, cible:ABS[ex].niveaux[0].de };
  Object.entries(D.logs).filter(([q, l]) => q !== k && l.abs?.[ex] && l.debut < borne).sort((a, b) => a[1].debut - b[1].debut)
    .forEach(([, l]) => { o = suivant(ex, l); });
  return o;
}
function reussi(ex, l) {
  const v = l.vals["abs-" + ex] || {};
  return Array.from({ length:NS }, (_, i) => v[i]?.[0] ?? 0).every(n => n >= l.abs[ex].cible);
}
function suivant(ex, l) {
  const { niv, cible } = l.abs[ex], N = ABS[ex].niveaux;
  if (!reussi(ex, l)) return { niv, cible };
  if (cible + ABS[ex].pas <= N[niv].a) return { niv, cible:cible + ABS[ex].pas };
  return niv < N.length - 1 ? { niv:niv + 1, cible:N[niv + 1].de } : { niv, cible };
}
function blocs(sel, c = D.cycle) {
  const k = cle(sel, c), l = log(k);
  const prog = blocsProg(sel).map((b, i) => {
    const series = b.series.map(s => s.map(x => ({ ...x })));
    for (let n = 0; n < (l.extra["b" + i] || 0); n++) {
      const d = series.at(-1);
      series.push(d.map((x, j) => ({ ...x, n:x.n === "max" ? "max" : x.n + (b.pas?.[j] || 0) })));
    }
    return { ...b, id:"b" + i, series };
  });
  const abs = AK.map(ex => {
    const o = objectif(ex, k), n = ABS[ex].niveaux[o.niv];
    return { id:"abs-" + ex, abs:ex, nom:n.nom, note:n.aide, repos:ABS[ex].repos, cible:o.cible, series:Array.from({ length:NS }, () => [{ ex, n:o.cible, u:ABS[ex].u }]) };
  });
  return [...prog, ...abs];
}
const faites = (b, l) => b.series.filter((_, i) => l.vals[b.id]?.[i]).length;
const etat = sel => { const l = D.logs[cle(sel)]; return !l ? "" : l.fin ? "done" : "part"; };
const nomEx = x => x.lib || EX[x.ex] || ABS[x.ex]?.titre || x.ex;
const accord = (x, n) => n === 1 && !x.lib ? nomEx(x).replace(/^(traction|pompe)s/, "$1") : nomEx(x);
const qte = (n, x) => n === "max" ? "max" : `${n}${x.u === "s" ? "″" : ""}`;

function vueSeances() {
  const nw = D.programme?.semaines?.length || 4, l = log(cle()), bs = blocs(D.sel);
  let h = `<div class="head"><div><h1>Carnet Tractions</h1><p class="mut">Cycle ${D.cycle}${D.programme ? " · " + esc(D.programme.nom) : ""}</p></div></div>`;
  if (!D.programme) h += `<section class="card"><h2>Ajoute ton programme</h2><p>Choisis le fichier du programme. Il reste sur ton téléphone.</p>
    <button class="btn pri wide" data-a="import">Choisir le fichier</button><button class="link" data-a="coller">Coller le contenu à la place</button></section>`;
  if (!D.programme && !Object.keys(D.logs).length) return h + `<p class="mut">Tes séances et tes abdos s’afficheront ici dès que le programme sera ajouté.</p>`;
  if (!D.programme) h += `<p class="mut" style="margin-bottom:14px">Sans programme, chaque séance ne montre que les deux exercices d’abdos.</p>`;
  h += `<div class="weeks">` + Array.from({ length:nw }, (_, w) => `<div class="week"><span>Semaine ${w + 1}</span>` +
    [1, 2, 3].map(s => { const k = `${w + 1}-${s}`, e = etat(k); return `<button class="sess ${e}" data-sel="${k}" aria-current="${k === D.sel}" aria-label="Semaine ${w + 1}, séance ${s}${e === "done" ? ", faite" : e ? ", en cours" : ""}">${s}${e ? `<small>${e === "done" ? "✓ " + jour(D.logs[cle(k)].fin) : "en cours"}</small>` : ""}</button>`; }).join("") + `</div>`).join("") + `</div>`;
  const [w, s] = D.sel.split("-");
  h += `<div class="head"><h2 id="seance">Semaine ${w}, séance ${s}</h2></div>`;
  h += bs.map((b, i) => (b.abs && !bs[i - 1]?.abs ? `<div class="head" style="margin-top:22px"><h2>Abdos</h2></div>` : "") + carte(b, l)).join("");
  h += l.fin ? `<section class="card"><h3>Séance terminée le ${jour(l.fin)}</h3>${bilanAbs(l)}${l.note ? `<p>${esc(l.note)}</p>` : ""}<div class="acts"><button class="link" data-a="fin">Modifier la note</button><button class="link" data-a="efface">Effacer la séance</button></div></section>`
    : `<button class="btn pri wide" data-a="fin">Terminer la séance</button>`;
  if (Array.from({ length:nw }, (_, w) => [1, 2, 3].map(s => `${w + 1}-${s}`)).flat().every(k => etat(k) === "done"))
    h += `<section class="card" style="margin-top:12px"><h2>Cycle ${D.cycle} terminé</h2><p>Note tes nouveaux max dans Évolution, puis recommence : tes abdos reprennent là où tu en es.</p><button class="btn pri wide" data-a="cycle">Commencer le cycle ${D.cycle + 1}</button></section>`;
  if (D.cycle > 1 && !Object.keys(D.logs).some(k => k.startsWith(D.cycle + "-"))) h += `<button class="link" data-a="cycleRetour">Revenir au cycle ${D.cycle - 1}</button>`;
  return h;
}
function bilanAbs(l) {
  return AK.filter(ex => l.abs?.[ex]).map(ex => { const a = l.abs[ex], n = suivant(ex, l), u = ABS[ex].u;
    const t = n.niv !== a.niv ? `passe à « ${ABS[ex].niveaux[n.niv].nom} », 3 × ${n.cible}${u && " s"}` : n.cible !== a.cible ? `3 × ${n.cible}${u && " s"}` : `on garde 3 × ${n.cible}${u && " s"}`;
    return `<p class="${reussi(ex, l) ? "up" : "mut"}">${ABS[ex].titre}, la prochaine fois : ${t}</p>`; }).join("");
}
function carte(b, l) {
  const v = l.vals[b.id] || {}, simple = !b.tours && b.series.every(s => s.length === 1) && !b.series[0][0].lib;
  const unique = simple && !b.abs && b.series.length === 1;
  let h = `<section class="card ${b.abs ? "abs" : ""}"><div class="bh"><h3>${esc(b.nom)}</h3><span class="cnt">${b.tours ? `${b.chrono.type} ${b.chrono.min} min` : `${faites(b, l)}/${b.series.length}`}</span></div>`;
  if (b.abs) h += `<p>Objectif : <b>3 × ${b.cible}${ABS[b.abs].u ? " s" : ""}</b></p>`;
  if (b.texte) h += `<p>${esc(b.texte)}</p>`;
  if (b.note) h += `<p class="mut">${esc(b.note)}</p>`;
  if (simple && !unique) h += `<div class="pills">` + b.series.map((s, i) => { const x = s[0], d = v[i];
      return `<button class="pill ${d ? "on" : ""}" data-b="${b.id}" data-i="${i}" aria-label="Série ${i + 1}, ${d ? "faite : " + d[0] : "objectif " + x.n}">${qte(d ? d[0] : x.n, x)}</button>`; }).join("") + `</div>`;
  else h += b.series.map((s, i) => { const d = v[i];
      return `<button class="row ${d ? "on" : ""}" data-b="${b.id}" data-i="${i}" aria-pressed="${!!d}"><span class="its">${b.tours ? `<span><b>${d ? d[0] : b.tours}</b> tours de</span>` : ""}${s.map((x, j) => `<span><b>${qte(b.tours || !d ? x.n : d[j], x)}</b> ${esc(accord(x, b.tours || !d ? x.n : d[j]))}</span>`).join("")}</span><span class="tick">${d ? "✓" : ""}</span></button>`; }).join("");
  h += `<div class="acts">`;
  if (b.chrono) h += `<button class="link" data-chrono="${b.id}">Lancer le chrono</button>`;
  if (!b.tours && !b.abs) { h += `<button class="link" data-plus="${b.id}">+ Série</button>`;
    if (l.extra[b.id]) h += `<button class="link" data-moins="${b.id}">− Série</button>`; }
  return h + `</div></section>`;
}

function valider(id, i) {
  const b = blocs(D.sel).find(x => x.id === id), s = b.series[i], deja = log(cle()).vals[id]?.[i];
  if (deja || b.tours === "max" || (!b.tours && s.some(x => x.n === "max"))) return editer(b, i, deja);
  poser(b, i, b.tours ? [b.tours] : s.map(x => x.n));
}
function poser(b, i, vals) {
  const l = ouvrir(cle()), neuve = !l.vals[b.id]?.[i];
  if (b.abs) { l.abs ||= {}; l.abs[b.abs] ||= objectif(b.abs, cle()); }
  (l.vals[b.id] ||= {})[i] = vals; save(); rendre();
  const bs = blocs(D.sel), reste = bs.some(x => faites(x, l) < x.series.length);
  if (neuve && !l.fin && reste && !b.tours) lancer({ type:"Repos", total:b.repos || D.prefs.repos });
}
function editer(b, i, d) {
  const champs = b.tours ? [{ lib:"tours complets", n:b.tours }] : b.series[i];
  dialogue(`<form method="dialog"><h2>${esc(b.nom)}</h2><p class="mut">${b.tours ? "Nombre de tours" : "Série " + (i + 1) + " : ce que tu as vraiment fait"}</p>` +
    champs.map((x, j) => `<div class="step"><label for="f${j}">${esc(nomEx(x))}${x.u === "s" ? " (s)" : ""}</label><button type="button" data-d="-1" data-f="f${j}" aria-label="Moins">−</button><input id="f${j}" type="number" inputmode="numeric" min="0" max="999" value="${d ? d[j] : x.n === "max" ? "" : x.n}" placeholder="max"><button type="button" data-d="1" data-f="f${j}" aria-label="Plus">+</button></div>`).join("") +
    `<button class="btn pri wide" value="ok">Enregistrer</button><div class="two">${d ? `<button class="btn" value="vide">Pas faite</button>` : ""}<button class="btn" value="">Annuler</button></div></form>`, r => {
      if (r === "ok") {
        const vals = champs.map((_, j) => Math.min(999, Math.max(0, Math.round(+$("#f" + j).value || 0))));
        poser(b, i, vals);
      } else if (r === "vide") {
        const l = D.logs[cle()]; delete l.vals[b.id][i];
        if (!Object.keys(l.vals[b.id]).length) { delete l.vals[b.id]; if (b.abs) delete l.abs[b.abs]; }
        save(); rendre();
      }
    });
}
function dialogue(html, fini) {
  const d = $("#dlg"); d.innerHTML = html; d.returnValue = "";
  d.onclose = () => fini?.(d.returnValue); d.showModal();
}
function terminer() {
  const l = log(cle()), vide = !Object.keys(l.vals).length;
  if (vide) return toast("Valide au moins une série d’abord");
  dialogue(`<form method="dialog"><h2>Séance terminée</h2><label>Note (facultatif)<textarea id="note" rows="3" placeholder="Forme, douleurs, prise…">${esc(l.note)}</textarea></label>
    <button class="btn pri wide" value="ok">Enregistrer</button><button class="btn wide" value="">Continuer la séance</button></form>`, r => {
      if (r !== "ok") return;
      l.note = $("#note").value.trim(); const premier = !l.fin; l.fin ||= Date.now(); stop();
      save(); rendre(); if (premier) toast("Séance enregistrée");
    });
}

/* ---------- Minuteur ---------- */
function bip(f = 880, n = 1) {
  if (!D.prefs.son || !audio) return;
  for (let i = 0; i < n; i++) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .25;
    o.frequency.value = f; g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .21); }
}
document.addEventListener("pointerup", () => { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== "running") audio.resume(); } catch (e) {} });
async function veille() { try { if (minuteur && !document.hidden) wake = await navigator.wakeLock?.request("screen"); } catch (e) {} }
function lancer(m) { stop(false); minuteur = { ...m, fin:Date.now() + m.total * 1000, min:0 }; minuteur.id = setInterval(tic, 250); tic(); veille(); }
function stop(cache = true) { if (minuteur) clearInterval(minuteur.id); minuteur = null; wake?.release?.().catch(() => {}); wake = null; if (cache) $("#dock").hidden = true; }
function tic() {
  const m = minuteur, reste = Math.max(0, Math.ceil((m.fin - Date.now()) / 1000)), d = $("#dock");
  if (!reste) { bip(1040, 3); const t = m.type; stop(); return toast(t === "Repos" ? "Repos terminé, série suivante" : `${t} terminé : note tes tours`); }
  let lib = m.type === "Repos" ? "Repos" : m.type;
  if (m.type === "EMOM") { const n = Math.floor((m.total - reste) / 60); if (n > m.min) { m.min = n; bip(); } lib = `EMOM, minute ${n + 1} sur ${m.total / 60}<br>prochain départ dans ${reste % 60 || 60} s`; }
  if (d.hidden || d.dataset.t !== m.type) { d.dataset.t = m.type; d.hidden = false;
    d.innerHTML = `<span class="t"></span><span class="l"></span>${m.type === "Repos" ? `<button data-a="t+">+30 s</button>` : ""}<button data-a="tstop">${m.type === "Repos" ? "Passer" : "Arrêter"}</button>`; }
  d.querySelector(".t").textContent = mmss(reste); d.querySelector(".l").innerHTML = lib;
}
document.addEventListener("visibilitychange", veille);

/* ---------- Évolution ---------- */
/* Total par exercice pour une séance. Les répétitions des AMRAP/EMOM comptent par tour complet. */
function totaux(k) {
  const l = D.logs[k], [c, w, s] = k.split("-"), T = {};
  blocs(`${w}-${s}`, +c).forEach(b => b.series.forEach((serie, i) => { const v = l.vals[b.id]?.[i]; if (!v) return;
    serie.forEach((x, j) => { const n = b.tours ? v[0] * x.n : v[j], e = x.ex === "mu" ? "pu" : x.ex === "db" ? "di" : x.ex; T[e] = (T[e] || 0) + n; }); }));
  return T;
}
const seancesTriees = () => Object.keys(D.logs).filter(k => Object.keys(D.logs[k].vals).length).sort((a, b) => D.logs[a].debut - D.logs[b].debut);
const echelle = m => { const p = 10 ** Math.floor(Math.log10(m || 1)); return [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= m && x % 1 === 0) || Math.ceil(m); };
function graph(pts, u, type) {
  const W = 340, H = 170, g = 34, b = 24, t = 20, top = echelle(Math.max(...pts.map(p => p.v), 1)), y = v => t + (H - t - b) * (1 - v / top), pas = (W - g) / pts.length, x = i => g + pas * (i + .5);
  let s = `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(pts.map(p => p.lib + " : " + p.v).join(", "))}">`;
  s += [0, top / 2, top].map(v => `<line class="g" x1="${g}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${g - 6}" y="${y(v) + 4}" text-anchor="end">${+v.toFixed(1)}</text>`).join("");
  if (type === "ligne" && pts.length > 1) s += `<polyline class="ln" points="${pts.map((p, i) => x(i) + "," + y(p.v)).join(" ")}"/>`;
  pts.forEach((p, i) => { const l = Math.min(24, pas - 3), Y = y(p.v), h = y(0) - Y, r = Math.min(4, h);
    s += type === "ligne" ? `<circle class="m" cx="${x(i)}" cy="${Y}" r="4.5"/>` : h > 0 ? `<path class="m" d="M${x(i) - l / 2},${y(0)}v${-(h - r)}q0,${-r} ${r},${-r}h${l - 2 * r}q${r},0 ${r},${r}v${h - r}z"/>` : "";
    if (i === pts.length - 1) s += `<text class="v" x="${x(i)}" y="${Y - 8}" text-anchor="middle">${p.v}${u}</text>`;
    if (i === pts.length - 1 || (i === 0 && pts.length > 2)) s += `<text x="${x(i)}" y="${H - 6}" text-anchor="${pts.length > 5 ? (i ? "end" : "start") : "middle"}" ${pts.length > 5 ? `dx="${i ? pas / 2 : -pas / 2}"` : ""}>${esc(p.court)}</text>`;
    s += `<rect class="hit" x="${g + pas * i}" y="0" width="${pas}" height="${H}" data-tip="${esc(p.lib + " : " + p.v + (u ? " s" : ""))}"><title>${esc(p.lib + " : " + p.v + (u ? " s" : ""))}</title></rect>`; });
  return s + `</svg>`;
}
const tableau = (pts, u, sup = "") => `<details><summary>Voir les chiffres</summary><table><tr><th>Séance</th><th>${u ? "Secondes" : "Total"}</th></tr>${[...pts].reverse().map(p => `<tr><td>${esc(p.lib)}</td><td>${p.v}</td></tr>`).join("")}</table>${sup}</details>`;
function vueEvolution() {
  const ks = seancesTriees(), tot = Object.fromEntries(ks.map(k => [k, totaux(k)])), som = e => ks.reduce((a, k) => a + (tot[k][e] || 0), 0), nf = n => n.toLocaleString("fr-BE");
  const [nom, u] = MAXI[graphe], uu = u ? "″" : "", titre = ABS[graphe]?.titre || nom;
  let h = `<div class="head"><h1>Évolution</h1></div><div class="stats"><div class="stat"><b>${ks.filter(k => D.logs[k].fin).length}</b><span>séances finies</span></div><div class="stat"><b>${nf(som("pu"))}</b><span>tractions</span></div><div class="stat"><b>${nf(som("di"))}</b><span>dips</span></div></div>`;
  h += `<div class="seg">${Object.keys(MAXI).map(e => `<button data-g="${e}" aria-pressed="${e === graphe}">${ABS[e]?.titre || MAXI[e][0]}</button>`).join("")}</div>`;
  if (ABS[graphe]) { const o = objectif(graphe, "~"), N = ABS[graphe].niveaux;
    h += `<section class="card"><h3>Prochain objectif : 3 × ${o.cible}${u && " s"}</h3><p>${N[o.niv].nom} (niveau ${o.niv + 1} sur ${N.length})</p><p class="mut">Tu réussis les 3 séries : ${ABS[graphe].pas === 1 ? "+1 répétition" : "+5 secondes"} à la séance suivante. À ${N[o.niv].a}${u && " s"}, ${o.niv < N.length - 1 ? `tu passes à « ${N[o.niv + 1].nom} »` : "tu es au dernier niveau"}.${o.niv ? " Le total baisse à chaque changement de niveau : l’exercice est plus dur." : ""}</p></section>`; }
  const pts = ks.filter(k => tot[k][graphe]).map(k => { const [c, w, s] = k.split("-"), a = D.logs[k].abs?.[graphe]; return { v:tot[k][graphe], court:jour(D.logs[k].debut), lib:`${jour(D.logs[k].debut)}, S${w} séance ${s}${D.cycle > 1 ? `, cycle ${c}` : ""}${a ? `, ${ABS[graphe].niveaux[a.niv].nom.toLowerCase()}` : ""}` }; });
  h += `<section class="card"><h3>${titre} : ${u ? "secondes" : "total"} par séance</h3>${pts.length ? graph(pts.slice(-15), uu, "barre") + tableau(pts, u) : `<p class="mut">Valide des séries dans une séance : le graphique apparaîtra ici.</p>`}</section>`;
  const ts = D.tests.filter(t => t.ex === graphe).sort((a, b) => a.date.localeCompare(b.date)), tp = ts.map(t => ({ v:t.val, court:jour(t.date + "T12:00"), lib:jour(t.date + "T12:00") }));
  const cible = D.programme?.prerequis?.[graphe];
  h += `<section class="card"><h3>${nom} : max en une série</h3>${tp.length ? graph(tp.slice(-15), uu, "ligne") : `<p class="mut">Teste ton max maintenant, puis à la fin de chaque cycle.</p>`}${cible ? `<p class="mut">Niveau conseillé pour commencer le programme : ${graphe === "pu" ? "6 à 8" : cible}.</p>` : ""}
    <button class="btn wide" data-a="test">Noter un max</button>${ts.length ? `<details><summary>Voir les tests</summary><table>${ts.map(t => `<tr><td>${jour(t.date + "T12:00")}</td><td>${t.val}${u && " s"}</td><td><button class="link" data-deltest="${D.tests.indexOf(t)}">Supprimer</button></td></tr>`).reverse().join("")}</table></details>` : ""}</section>`;
  return h;
}
function noterTest() {
  const [nom, u] = MAXI[graphe];
  dialogue(`<form method="dialog"><h2>${nom} : max en une série</h2><label>${u ? "Secondes" : "Répétitions"}<input id="tv" type="number" inputmode="numeric" min="0" max="999"></label><label>Date<input id="td" type="date" value="${isoJour()}"></label><button class="btn pri wide" value="ok">Enregistrer</button><button class="btn wide" value="">Annuler</button></form>`, r => {
    const v = Math.round(+$("#tv").value); if (r !== "ok") return; if (!(v > 0 && v <= 999) || !$("#td").value) return toast("Indique un nombre entre 1 et 999");
    D.tests.push({ ex:graphe, val:v, date:$("#td").value }); save(); rendre();
  });
}

/* ---------- Réglages ---------- */
function vueReglages() {
  return `<div class="head"><h1>Réglages</h1></div>
  <section class="card"><h3>Minuteur</h3><label>Repos quand le programme ne le précise pas<select id="repos">${[45, 60, 75, 90, 120, 150, 180].map(s => `<option value="${s}" ${s === D.prefs.repos ? "selected" : ""}>${mmss(s)}</option>`).join("")}</select></label><label class="sw">Bip à la fin du repos<input type="checkbox" id="son" ${D.prefs.son ? "checked" : ""}></label><p class="mut">Garde l’appli ouverte à l’écran : iOS coupe le bip quand elle est en arrière-plan.</p></section>
  <section class="card"><h3>Sauvegarde</h3><p>Tes séances sont enregistrées seulement sur ce téléphone. Exporte une sauvegarde de temps en temps.</p><button class="btn pri wide" data-a="export">Exporter une sauvegarde</button><button class="btn wide" data-a="import">Importer un programme ou une sauvegarde</button></section>
  <section class="card"><h3>Installer sur l’iPhone</h3><ol><li>Ouvre cette page dans Safari.</li><li>Touche Partager, puis « Sur l’écran d’accueil ».</li><li>Ouvre l’appli depuis l’icône et importe ton programme.</li></ol></section>
  ${D.programme ? `<section class="card"><h3>Programme</h3><p>${esc(D.programme.nom)}${D.programme.auteur ? ", " + esc(D.programme.auteur) : ""}</p></section>` : ""}
  <button class="btn danger wide" data-a="raz">Tout effacer</button>`;
}
function exporter() {
  const f = new File([JSON.stringify({ format:"carnet-tractions-sauvegarde/1", donnees:D })], `carnet-tractions-${isoJour()}.json`, { type:"application/json" });
  const lien = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  if (navigator.canShare?.({ files:[f] })) navigator.share({ files:[f] }).catch(e => { if (e.name !== "AbortError") lien(); }); else lien();
}
function progValide(p) {
  return Array.isArray(p?.semaines) && p.semaines.length > 0 && p.semaines.length <= 12 && p.semaines.every(w => Array.isArray(w) && w.length === 3 && w.every(s => Array.isArray(s?.blocs) && s.blocs.every(b =>
    typeof b.nom === "string" && Array.isArray(b.series) && b.series.length && (!b.tours || (b.chrono?.min > 0 && (b.tours === "max" || b.tours > 0))) && b.series.every(r => Array.isArray(r) && r.length && r.every(x => typeof x.ex === "string" && (x.n === "max" || Number.isFinite(x.n)))))));
}
function importer(txt) {
  let j; try { j = JSON.parse(txt); } catch (e) { return toast("Ce fichier n’est pas lisible"); }
  if (j.format === "carnet-tractions/1" && progValide(j)) {
    const go = () => { D.programme = j; D.sel = "1-1"; save(); vue = "seances"; rendre(); toast("Programme ajouté"); };
    return D.programme && Object.keys(D.logs).length ? confirmer("Remplacer le programme ?", "Tes séances déjà notées gardent leurs chiffres, mais seront lues avec le nouveau programme.", "Remplacer", go) : go();
  }
  const d = j.donnees;
  if (j.format === "carnet-tractions-sauvegarde/1" && d?.v === 1 && d.logs && Array.isArray(d.tests) && (!d.programme || progValide(d.programme))) {
    const go = () => { D = { ...neuf(), ...d }; save(); vue = "seances"; rendre(); toast("Sauvegarde restaurée"); };
    return Object.keys(D.logs).length ? confirmer("Restaurer cette sauvegarde ?", "Elle remplace tout ce qui est noté sur ce téléphone.", "Restaurer", go) : go();
  }
  toast("Ce fichier n’est ni un programme ni une sauvegarde");
}
function confirmer(t, p, ok, fn) { dialogue(`<form method="dialog"><h2>${t}</h2><p>${p}</p><button class="btn pri wide" value="ok">${ok}</button><button class="btn wide" value="">Annuler</button></form>`, r => r === "ok" && fn()); }
const choisir = () => { const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json"; i.onchange = async () => i.files[0] && importer(await i.files[0].text()); i.click(); };

/* ---------- Rendu et actions ---------- */
function rendre() {
  $("#app").innerHTML = { seances:vueSeances, evolution:vueEvolution, reglages:vueReglages }[vue]();
  $("#nav").innerHTML = [["seances", "Séances"], ["evolution", "Évolution"], ["reglages", "Réglages"]].map(([k, n]) => `<button data-v="${k}" ${k === vue ? 'aria-current="page"' : ""}>${n}</button>`).join("");
}
const actions = {
  import:choisir, fin:terminer, test:noterTest, export:exporter, tstop:() => stop(), "t+":() => { minuteur.fin += 30000; minuteur.total += 30; tic(); },
  coller:() => dialogue(`<form method="dialog"><h2>Coller le programme</h2><textarea id="txt" rows="6" aria-label="Contenu du fichier"></textarea><button class="btn pri wide" value="ok">Ajouter</button><button class="btn wide" value="">Annuler</button></form>`, r => r === "ok" && importer($("#txt").value)),
  efface:() => confirmer("Effacer cette séance ?", "Les séries notées seront perdues.", "Effacer", () => { delete D.logs[cle()]; save(); rendre(); }),
  cycle:() => { D.cycle++; D.sel = "1-1"; save(); rendre(); scrollTo(0, 0); },
  cycleRetour:() => { D.cycle--; save(); rendre(); },
  raz:() => confirmer("Tout effacer ?", "Programme, séances et tests seront supprimés de ce téléphone. C’est définitif.", "Tout effacer", () => { D = neuf(); save(); vue = "seances"; rendre(); })
};
document.addEventListener("click", e => {
  const tip = e.target.closest("[data-tip]"); if (tip) return toast(tip.dataset.tip);
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.f) { const i = $("#" + d.f); i.value = Math.max(0, (+i.value || 0) + +d.d); }
  else if (d.a) actions[d.a]();
  else if (d.v) { vue = d.v; rendre(); scrollTo(0, 0); }
  else if (d.sel) { D.sel = d.sel; save(); rendre(); $("#seance").scrollIntoView({ block:"start", behavior:matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }
  else if (d.b) valider(d.b, +d.i);
  else if (d.g) { graphe = d.g; rendre(); }
  else if (d.chrono) { const x = blocs(D.sel).find(y => y.id === d.chrono); lancer({ type:x.chrono.type, total:x.chrono.min * 60 }); }
  else if (d.plus) { const l = ouvrir(cle()); l.extra[d.plus] = (l.extra[d.plus] || 0) + 1; save(); rendre(); }
  else if (d.moins) { const l = ouvrir(cle()), n = blocs(D.sel).find(y => y.id === d.moins).series.length - 1; if (l.vals[d.moins]) delete l.vals[d.moins][n]; l.extra[d.moins]--; save(); rendre(); }
  else if (d.deltest) confirmer("Supprimer ce test ?", "", "Supprimer", () => { D.tests.splice(+d.deltest, 1); save(); rendre(); });
});
document.addEventListener("change", e => { if (e.target.id === "repos") { D.prefs.repos = +e.target.value; save(); } if (e.target.id === "son") { D.prefs.son = e.target.checked; save(); } });
rendre();
navigator.storage?.persist?.().catch(() => {});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
