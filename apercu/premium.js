// Espace premium — Au Rythme de tes Cycles
// Déblocage par code (contenus chiffrés AES-GCM), Lune personnelle selon le thème natal,
// sophrologie selon la phase, rituels de lune, recettes de saison.
(function(){
const LS_CODE='arv_premium_code', LS_THEME='arv_theme', LS_CACHE='arv_premium_cache';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const get=k=>{try{return localStorage.getItem(k);}catch(e){return null;}};
const set=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
const del=k=>{try{localStorage.removeItem(k);}catch(e){}};
const normCode=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const b64=u=>{let s='';u.forEach(b=>s+=String.fromCharCode(b));return btoa(s);};
const isoToday=()=>{const t=new Date();return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;};

let contenus=null, cleContenu=null, etat='verrouille', messageCode='';
const audioUrls={};

async function fetchOuCache(url,cacheKey,binaire){
  try{
    const r=await fetch(url+'?v='+Date.now(),{cache:'no-store'});
    if(!r.ok)throw new Error(r.status);
    if(binaire){const u=new Uint8Array(await r.arrayBuffer());set(cacheKey,b64(u));return u;}
    const t=await r.text();set(cacheKey,t);return JSON.parse(t);
  }catch(e){
    const c=get(cacheKey);if(!c)throw e;
    return binaire?unb64(c):JSON.parse(c);
  }
}
async function dechiffrer(cle,octets){
  const iv=octets.slice(0,12),ct=octets.slice(12);
  return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv},cle,ct));
}
// Renvoie {cle} si le code est valide aujourd'hui, {expire:true} s'il a expiré, null sinon
async function essayerCode(code){
  const cles=await fetchOuCache('premium-cles.json',LS_CACHE+'_cles',false);
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(normCode(code)),'PBKDF2',false,['deriveKey']);
  const jour=isoToday();
  for(const e of cles.entrees){
    try{
      const w=await crypto.subtle.deriveKey({name:'PBKDF2',salt:unb64(e.salt),iterations:cles.iter,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);
      const raw=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(e.iv)},w,unb64(e.k)));
      if(jour<e.du)return {pasEncore:e.du};
      if(jour>e.au)return {expire:true};
      return {cle:await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']),entree:e};
    }catch(err){/* pas ce code */}
  }
  return null;
}
async function debloquer(code,silencieux){
  etat='chargement';
  if(!silencieux)render();
  else{const z=document.getElementById('premium-zone');if(z)z.innerHTML='<div class="prem-card"><div class="prem-note" style="margin:0;text-align:center;">✨ Ouverture de ton espace…</div></div>';}
  try{
    const r=await essayerCode(code);
    if(!r||!r.cle){
      etat='verrouille';
      if(r&&r.expire){messageCode="Ton nouveau mois t'attend dans ta boîte mail : touche le bouton « Ouvrir mon espace » de mon dernier message.";}
      else if(r&&r.pasEncore){messageCode="Ce code sera actif à partir du "+r.pasEncore.split('-').reverse().join('/')+".";}
      else if(silencieux&&get(LS_CODE)){messageCode="Ton nouveau mois t'attend dans ta boîte mail : touche le bouton « Ouvrir mon espace » de mon dernier message.";}
      else {messageCode="Ce code ne fonctionne pas. Vérifie-le dans ton mail de confirmation.";}
      render();return;
    }
    const bin=await fetchOuCache('premium.bin',LS_CACHE+'_bin',true);
    contenus=JSON.parse(new TextDecoder().decode(await dechiffrer(r.cle,bin)));
    cleContenu=r.cle;set(LS_CODE,normCode(code));etat='ouvert';messageCode='';
  }catch(e){
    etat='verrouille';messageCode="Impossible de vérifier ton code pour le moment. Vérifie ta connexion et réessaie.";
  }
  render();
}

// ---------- Thème natal ----------
function themeSauve(){try{return JSON.parse(get(LS_THEME)||'null');}catch(e){return null;}}
function calculerTheme(n){if(!n||typeof Natal==='undefined')return null;try{return Natal.themeNatal(n);}catch(e){return null;}}
function maisonDuJour(theme){
  const now=new Date();const midi=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12);
  const l=Natal.luneDuJour(midi,theme);
  if(l.maison)return {signe:l.signe,maison:l.maison,solaire:false};
  // sans heure de naissance : maisons solaires (le signe du Soleil sert de maison 1)
  const s=theme.planetes.Soleil.idx;return {signe:l.signe,maison:((l.idx-s+12)%12)+1,solaire:true};
}

// ---------- Rendu ----------
function carte(titre,html,extra){return `<div class="prem-card"${extra||''}><div class="prem-label">${titre}</div>${html}</div>`;}
function renderVerrouille(z){
  z.innerHTML=`
  <div class="prem-card prem-teaser">
    <div class="prem-label">✨ Ton espace personnel</div>
    <div class="prem-title">Va plus loin au rythme de ton cycle</div>
    <ul class="prem-list">
      <li>🌙 <b>Ta Lune personnelle</b> — chaque jour, la Lune lue dans ton thème natal</li>
      <li>🧘‍♀️ <b>Ta pratique du jour</b> — une sophrologie courte selon ta phase</li>
      <li>✨ <b>Rituels</b> de nouvelle et de pleine lune</li>
      <li>🍲 <b>Recettes de saison</b> simples et faciles</li>
    </ul>
    ${`<a class="btn-save prem-btn" style="display:block;text-align:center;text-decoration:none;margin-top:14px;" href="https://aurythmeduvivant.github.io/aurythmedetescycles/decouvrir/">${messageCode?'Renouveler mon accès':'Découvrir l\'espace'}</a>`}
    <div class="field-label" style="margin-top:16px;">J'ai déjà un code</div>
    <input id="prem-code" class="prem-input" placeholder="ARDV-XXXX-XXXX" autocomplete="off" autocapitalize="characters" value="${esc(get(LS_CODE)||'')}">
    ${messageCode?`<div class="prem-msg">${esc(messageCode)}</div>`:''}
    <button class="btn-save prem-btn" id="prem-ok">${etat==='chargement'?'Vérification…':'Débloquer mon espace'}</button>
  </div>`;
  document.getElementById('prem-ok').onclick=()=>{const v=document.getElementById('prem-code').value;if(normCode(v).length>=8)debloquer(v);else{messageCode="Entre le code reçu par mail.";render();}};
}
function renderFormTheme(z,n){
  n=n||{};
  const v=(k,def)=>n[k]!=null?n[k]:def;
  const dateVal=n.y?`${n.y}-${String(n.mo).padStart(2,'0')}-${String(n.d).padStart(2,'0')}`:'';
  const heureVal=n.heureConnue!==false&&n.h!=null?`${String(n.h).padStart(2,'0')}:${String(n.mi).padStart(2,'0')}`:'';
  z.insertAdjacentHTML('beforeend',carte('🌙 Ton thème natal',`
    <div class="conseil-item" style="margin-bottom:10px;">Entre ta naissance une seule fois : la Lune du jour sera lue dans <b>ton</b> thème.</div>
    <div class="field-label">Date de naissance</div><input type="date" id="th-date" class="prem-input" value="${dateVal}">
    <div class="field-label">Heure de naissance</div><input type="time" id="th-heure" class="prem-input" value="${heureVal}">
    <label class="prem-check"><input type="checkbox" id="th-sansheure" ${n.heureConnue===false?'checked':''}> Je ne connais pas mon heure</label>
    <div class="field-label">Lieu de naissance</div>
    <div style="display:flex;gap:6px;"><input id="th-lieu" class="prem-input" style="flex:1;margin:0;" placeholder="Ville" value="${esc(v('lieu',''))}"><button class="btn-cancel" id="th-cherche" style="padding:10px 12px;">Chercher</button></div>
    <div id="th-resultats"></div>
    <div class="prem-msg" id="th-msg"></div>
    <button class="btn-save prem-btn" id="th-ok">Calculer mon thème</button>`));
  let lieu=n.lat!=null?{nom:n.lieu,lat:n.lat,lon:n.lon,tz:n.tz}:null;
  const msg=t=>{document.getElementById('th-msg').textContent=t||'';};
  document.getElementById('th-cherche').onclick=async()=>{
    const q=document.getElementById('th-lieu').value.trim();if(q.length<2)return;
    const box=document.getElementById('th-resultats');box.innerHTML='<div class="conseil-item">Recherche…</div>';
    try{
      const r=await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=fr&format=json&name='+encodeURIComponent(q));
      const j=await r.json();
      if(!j.results||!j.results.length){box.innerHTML='<div class="conseil-item">Aucune ville trouvée. Essaie une ville proche.</div>';return;}
      box.innerHTML=j.results.map((x,i)=>`<button class="prem-lieu" data-i="${i}">${esc(x.name)}<span>${esc([x.admin2||x.admin1,x.country].filter(Boolean).join(', '))}</span></button>`).join('');
      box.querySelectorAll('.prem-lieu').forEach(b=>b.onclick=()=>{const x=j.results[+b.dataset.i];lieu={nom:x.name,lat:x.latitude,lon:x.longitude,tz:x.timezone};document.getElementById('th-lieu').value=x.name;box.innerHTML=`<div class="conseil-item">📍 ${esc(x.name)} — ${esc(x.country||'')}</div>`;});
    }catch(e){box.innerHTML='<div class="conseil-item">Recherche impossible hors connexion.</div>';}
  };
  document.getElementById('th-ok').onclick=()=>{
    const dv=document.getElementById('th-date').value,hv=document.getElementById('th-heure').value,sans=document.getElementById('th-sansheure').checked;
    if(!dv)return msg('Indique ta date de naissance.');
    if(!sans&&!hv)return msg("Indique ton heure de naissance, ou coche « Je ne connais pas mon heure ».");
    if(!lieu)return msg('Cherche ta ville de naissance puis choisis-la dans la liste.');
    const [y,mo,d]=dv.split('-').map(Number);const [h,mi]=(hv||'12:00').split(':').map(Number);
    const nn={y,mo,d,h,mi,heureConnue:!sans,lieu:lieu.nom,lat:lieu.lat,lon:lieu.lon,tz:lieu.tz};
    if(!calculerTheme(nn))return msg('Le calcul a échoué. Vérifie les informations.');
    set(LS_THEME,JSON.stringify(nn));render();
  };
}
function renderOuvert(z){
  const c=contenus;
  const y=today.getFullYear(),m=today.getMonth(),d=today.getDate();
  const entry=(typeof data!=='undefined'&&data[dkey(y,m,d)])||{};
  const parts=[];
  // 1. Lune personnelle
  const n=themeSauve(),theme=calculerTheme(n);
  z.innerHTML='';
  if(theme){
    const md=maisonDuJour(theme);
    const t=(c.maisons||[])[md.maison-1]||{};
    parts.push(carte('🌙 Ta Lune du jour',`
      <div class="prem-title">La Lune en ${esc(md.signe)} traverse ta maison ${md.maison}</div>
      ${t.theme?`<div class="conseil-sub">${esc(t.theme)}</div>`:''}
      <div class="conseil-item">${esc(t.texte||'')}</div>
      ${md.solaire?'<div class="prem-note">Calculé sans heure de naissance, à partir de ton signe solaire.</div>':''}`));
  }
  // 2. Pratique de sophrologie selon la phase
  const ph=(typeof cyclePhase==='function')?cyclePhase(y,m,d,entry):null;
  if(c.sophro){
    const s=ph!=null?c.sophro[ph]:null;
    if(s){
      const a=s.audio&&c.audios&&c.audios[s.audio];
      parts.push(carte('🧘‍♀️ Ta pratique du jour',`
        <div class="prem-title">${esc(s.titre)}</div>
        <div class="conseil-sub">${esc(s.phase)}</div>
        <div class="conseil-item">${esc(s.intro)}</div>
        ${a?`<button class="btn-cancel prem-audio" data-audio="${esc(s.audio)}">▶︎ Écouter (${esc(s.duree||'')})</button><div class="prem-player" id="pl-${esc(s.audio)}"></div>`:'<div class="prem-note">🎧 Ton audio arrive très bientôt.</div>'}`));
    } else {
      parts.push(carte('🧘‍♀️ Ta pratique du jour',`<div class="conseil-item">Note tes jours de règles dans l'Agenda : je te proposerai chaque jour la pratique adaptée à ta phase.</div>`));
    }
  }
  // 3. Rituel de lune (jour J et lendemain)
  const lun=ritueldujour(y,m,d);
  if(lun&&c.rituels&&c.rituels[lun]){
    const r=c.rituels[lun];const a=r.audio&&c.audios&&c.audios[r.audio];
    parts.push(carte(lun==='nouvelle'?'🌑 Rituel de nouvelle lune':'🌕 Rituel de pleine lune',`
      <div class="prem-title">${esc(r.titre)}</div>
      <div class="conseil-item">${esc(r.intro)}</div>
      <ol class="prem-steps">${r.etapes.map(e=>`<li>${esc(e)}</li>`).join('')}</ol>
      ${a?`<button class="btn-cancel prem-audio" data-audio="${esc(r.audio)}">▶︎ Écouter le rituel guidé</button><div class="prem-player" id="pl-${esc(r.audio)}"></div>`:''}`));
  }
  // 4. Recette de saison
  const saison=(typeof seasonOf==='function'&&seasonOf(y,m,d))?seasonOf(y,m,d).n:null;
  let rec=(c.recettes||[]).filter(r=>r.saison===saison);
  if(!rec.length)rec=c.recettes||[]; // saison pas encore rédigée : on garde les dernières recettes
  if(rec.length){
    // priorité aux recettes adaptées à la phase du jour
    const adaptees=ph!=null?rec.filter(r=>!r.ph||r.ph.includes(ph)):rec;
    const choix=adaptees.length?adaptees:rec;
    const r=choix[Math.floor(Date.UTC(y,m,d)/86400000)%choix.length];
    parts.push(carte('🍲 Ta recette de saison',`
      <div class="prem-title">${esc(r.titre)}</div>
      <div class="prem-note" style="margin-top:0;">⏱ ${esc(r.temps)} · ${esc(r.portions)}</div>
      <div class="conseil-item">${esc(r.pourquoi)}</div>
      <button class="btn-cancel prem-voir" data-rec="${esc(r.id)}">Voir la recette</button>
      <button class="btn-cancel prem-toutes">Toutes les recettes (${rec.length})</button>`));
  }
  // 5. Mon thème
  z.insertAdjacentHTML('beforeend',parts.join(''));
  if(theme){
    const S=c.signes||{};const p=theme.planetes;
    const ligne=(lab,obj,cle)=>`<div class="conseil-sub">${lab} en ${esc(obj.signe)}</div><div class="conseil-item">${esc((S[cle]||[])[obj.idx]||'')}</div>`;
    z.insertAdjacentHTML('beforeend',carte('✨ Ton thème en trois clés',
      ligne('☀️ Soleil',p.Soleil,'Soleil')+ligne('🌙 Lune',p.Lune,'Lune')+(theme.asc?ligne('⬆️ Ascendant',theme.asc,'Ascendant'):'<div class="prem-note">Ajoute ton heure de naissance pour découvrir ton ascendant.</div>')+
      `<button class="btn-cancel prem-modif" id="th-modif">Modifier ma naissance</button>`));
    document.getElementById('th-modif').onclick=()=>{z.innerHTML='';renderFormTheme(z,n);};
  } else {
    renderFormTheme(z,n);
  }
  z.querySelectorAll('.prem-audio').forEach(b=>b.onclick=()=>jouer(b.dataset.audio,b));
  z.querySelectorAll('.prem-voir').forEach(b=>b.onclick=()=>ouvrirRecette(b.dataset.rec));
  z.querySelectorAll('.prem-toutes').forEach(b=>b.onclick=()=>ouvrirListe(saison));
}
function ritueldujour(y,m,d){
  if(typeof MOON_DATA==='undefined')return null;
  for(const off of [0,-1]){
    const t=new Date(y,m,d+off);const e=MOON_DATA[dkey(t.getFullYear(),t.getMonth(),t.getDate())];
    if(e==='🌑')return 'nouvelle';if(e==='🌕')return 'pleine';
  }
  return null;
}
async function jouer(nom,btn){
  const box=document.getElementById('pl-'+nom);if(!box)return;
  if(!audioUrls[nom]){
    btn.textContent='Chargement…';
    try{
      const a=contenus.audios[nom];
      const r=await fetch(a.fichier);const u=new Uint8Array(await r.arrayBuffer());
      audioUrls[nom]=URL.createObjectURL(new Blob([await dechiffrer(cleContenu,u)],{type:a.type}));
    }catch(e){btn.textContent='Audio indisponible pour le moment';return;}
  }
  btn.style.display='none';
  box.innerHTML=`<audio controls autoplay src="${audioUrls[nom]}" style="width:100%;margin-top:8px;"></audio>`;
}
function modal(html){
  const bg=document.getElementById('prem-bg');bg.querySelector('.modal-body').innerHTML=html;bg.classList.add('open');
  bg.querySelector('.modal').scrollTop=0;
}
function ouvrirRecette(id){
  const r=(contenus.recettes||[]).find(x=>x.id===id);if(!r)return;
  modal(`<div class="modal-date">${esc(r.titre)}</div>
    <div class="prem-note" style="margin:0 0 10px;">⏱ ${esc(r.temps)} · ${esc(r.portions)}${r.phase?' · '+esc(r.phase):''}</div>
    <div class="conseil-item" style="margin-bottom:12px;">${esc(r.pourquoi)}</div>
    <div class="field-label">Ingrédients</div><ul class="prem-ing">${r.ingredients.map(i=>`<li>${esc(i)}</li>`).join('')}</ul>
    <div class="field-label">Préparation</div><ol class="prem-steps">${r.etapes.map(e=>`<li>${esc(e)}</li>`).join('')}</ol>
    ${r.astuce?`<div class="conseil-block" style="margin-top:12px;"><div class="conseil-item">💡 ${esc(r.astuce)}</div></div>`:''}`);
}
function ouvrirListe(saison){
  let rec=(contenus.recettes||[]).filter(r=>r.saison===saison);
  if(!rec.length)rec=contenus.recettes||[];
  modal(`<div class="modal-date">Recettes · ${esc(rec[0]?rec[0].saison:saison)}</div>`+rec.map(r=>`<button class="prem-lieu prem-rl" data-rec="${esc(r.id)}">${esc(r.titre)}<span>⏱ ${esc(r.temps)}</span></button>`).join(''));
  document.querySelectorAll('.prem-rl').forEach(b=>b.onclick=()=>ouvrirRecette(b.dataset.rec));
}
function render(){
  const z=document.getElementById('premium-zone');if(!z)return;
  if(etat==='ouvert'&&contenus)renderOuvert(z);else renderVerrouille(z);
}
// Lien magique reçu par mail : .../#acces=CODE (le code ne quitte jamais le téléphone)
let depuisLien=false;
(function(){
  const m=(location.hash||'').match(/acces=([A-Za-z0-9-]+)/);
  if(m){set(LS_CODE,normCode(m[1]));depuisLien=true;
    try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}}
})();
let tente=false;
window.Premium={render(){
  if(!tente&&get(LS_CODE)){tente=true;debloquer(get(LS_CODE),true);return;}
  render();
}};
document.addEventListener('DOMContentLoaded',()=>{
  if(depuisLien){const t=document.querySelector('.tab[data-tab="conseils"]');if(t)setTimeout(()=>t.click(),2700);}
  const bg=document.getElementById('prem-bg');
  if(bg){bg.addEventListener('click',e=>{if(e.target===bg)bg.classList.remove('open');});
    document.getElementById('prem-close').onclick=()=>bg.classList.remove('open');}
});
})();
