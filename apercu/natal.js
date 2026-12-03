// Calcul du thème natal — Au Rythme de tes Cycles (premium)
// Dépend de astronomy-engine (objet global Astronomy). Zodiaque tropical, maisons Placidus.
(function(root){
const A = (typeof Astronomy!=='undefined')?Astronomy:require('astronomy-engine');
const D2R=Math.PI/180, R2D=180/Math.PI;
const norm=x=>((x%360)+360)%360;
const SIGNES=['Bélier','Taureau','Gémeaux','Cancer','Lion','Vierge','Balance','Scorpion','Sagittaire','Capricorne','Verseau','Poissons'];
const ASTRES=[['Soleil','Sun'],['Lune','Moon'],['Mercure','Mercury'],['Vénus','Venus'],['Mars','Mars'],['Jupiter','Jupiter'],['Saturne','Saturn'],['Uranus','Uranus'],['Neptune','Neptune'],['Pluton','Pluto']];

// Heure locale (fuseau IANA) -> instant UTC, en tenant compte de l'heure d'été historique
function localToUTC(y,mo,d,h,mi,tz){
  let guess=Date.UTC(y,mo-1,d,h,mi);
  for(let i=0;i<3;i++){
    const p=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(new Date(guess));
    const g=k=>+p.find(x=>x.type===k).value;
    const shown=Date.UTC(g('year'),g('month')-1,g('day'),g('hour'),g('minute'));
    guess+=Date.UTC(y,mo-1,d,h,mi)-shown;
  }
  return new Date(guess);
}
function obliquite(t){ // obliquité vraie (approx. IAU, nutation simplifiée), degrés
  const T=t.tt/36525;
  const eps0=23.43929111-(46.8150*T+0.00059*T*T-0.001813*T*T*T)/3600;
  const om=(125.04452-1934.136261*T)*D2R, L=(280.4665+36000.7698*T)*D2R, Lp=(218.3165+481267.8813*T)*D2R;
  return eps0+(9.20*Math.cos(om)+0.57*Math.cos(2*L)+0.10*Math.cos(2*Lp)-0.09*Math.cos(2*om))/3600;
}
function longitude(body,t){
  if(body==='Moon') return A.EclipticGeoMoon(t).lon;
  if(body==='Sun') return A.SunPosition(t).elon;
  return A.Ecliptic(A.GeoVector(A.Body[body],t,true)).elon;
}
function placidus(armc,eps,phi){
  const e=eps*D2R, f=phi*D2R;
  const mc=norm(Math.atan2(Math.sin(armc*D2R),Math.cos(armc*D2R)*Math.cos(e))*R2D);
  const asc=norm(Math.atan2(Math.cos(armc*D2R),-(Math.sin(armc*D2R)*Math.cos(e)+Math.tan(f)*Math.sin(e)))*R2D);
  const cusp=(offset,frac,above)=>{ // itération Placidus
    let ra=norm(armc+offset);
    for(let i=0;i<50;i++){
      const lam=Math.atan2(Math.sin(ra*D2R),Math.cos(ra*D2R)*Math.cos(e));
      const dec=Math.asin(Math.sin(e)*Math.sin(lam));
      let x=Math.tan(f)*Math.tan(dec); x=Math.max(-1,Math.min(1,x));
      const ad=Math.asin(x)*R2D;
      const nra=above? norm(armc+frac*(90+ad)) : norm(armc+180-frac*(90-ad));
      if(Math.abs(nra-ra)<1e-7){ra=nra;break;} ra=nra;
    }
    return norm(Math.atan2(Math.sin(ra*D2R),Math.cos(ra*D2R)*Math.cos(e))*R2D);
  };
  const c=new Array(13);
  c[10]=mc; c[1]=asc;
  if(Math.abs(phi)<66){
    c[11]=cusp(30,1/3,true); c[12]=cusp(60,2/3,true);
    c[2]=cusp(120,2/3,false); c[3]=cusp(150,1/3,false);
  } else { // cercle polaire : repli en maisons égales
    c[11]=norm(asc+300);c[12]=norm(asc+330);c[2]=norm(asc+30);c[3]=norm(asc+60);
  }
  c[4]=norm(c[10]+180);c[5]=norm(c[11]+180);c[6]=norm(c[12]+180);
  c[7]=norm(c[1]+180);c[8]=norm(c[2]+180);c[9]=norm(c[3]+180);
  return c.slice(1);
}
function maisonDe(lon,cusps){
  for(let i=0;i<12;i++){
    const a=cusps[i], b=cusps[(i+1)%12];
    const span=norm(b-a), pos=norm(lon-a);
    if(pos<span) return i+1;
  }
  return 1;
}
function signeDe(lon){const s=Math.floor(norm(lon)/30);return {signe:SIGNES[s],idx:s,deg:norm(lon)-s*30};}
function fmt(lon){const s=signeDe(lon);let d=Math.floor(s.deg);let m=Math.round((s.deg-d)*60);if(m===60){d++;m=0;}return `${d}°${String(m).padStart(2,'0')}' ${s.signe}`;}

// naissance: {y,mo,d,h,mi,tz,lat,lon} ; heureConnue=false -> midi, sans ascendant ni maisons
function themeNatal(n){
  const heure=n.heureConnue!==false;
  const utc=localToUTC(n.y,n.mo,n.d,heure?n.h:12,heure?n.mi:0,n.tz);
  const t=A.MakeTime(utc);
  const planetes={};
  for(const [fr,en] of ASTRES){const lon=longitude(en,t);planetes[fr]={lon,...signeDe(lon)};}
  const out={utc:utc.toISOString(),planetes,heureConnue:heure};
  if(heure){
    const armc=norm(A.SiderealTime(t)*15+n.lon);
    const cusps=placidus(armc,obliquite(t),n.lat);
    out.cusps=cusps; out.asc={lon:cusps[0],...signeDe(cusps[0])}; out.mc={lon:cusps[9],...signeDe(cusps[9])};
    for(const k in planetes) planetes[k].maison=maisonDe(planetes[k].lon,cusps);
  }
  return out;
}
// Lune du jour (à midi local) et maison natale traversée
function luneDuJour(date,theme){
  const t=A.MakeTime(date);
  const lon=longitude('Moon',t);
  const r={lon,...signeDe(lon)};
  if(theme&&theme.cusps) r.maison=maisonDe(lon,theme.cusps);
  return r;
}
const api={themeNatal,luneDuJour,localToUTC,fmt,signeDe,maisonDe,SIGNES};
if(typeof module!=='undefined') module.exports=api; else root.Natal=api;
})(this);
