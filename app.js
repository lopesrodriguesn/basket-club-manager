const ROLES = [{k:'table', label:'Table de marque', icon:'📋'}, {k:'bar', label:'Buvette / bar', icon:'🥤'}];
const sb = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
const S = {teams:[], matches:[], signups:[], me:null, kids:[], uid:null, admin:false, code:null, tab:'matches', filter:null};
const $ = s => document.querySelector(s);
const today = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const fmtDate = d => new Date(d+'T12:00').toLocaleDateString('fr-CH',{weekday:'short',day:'numeric',month:'short'});
const hhmm = t => (t||'').slice(0,5);
function h(tag, attrs, ...kids){
  const e = document.createElement(tag);
  for(const [k,v] of Object.entries(attrs||{})){
    if(k==='class') e.className=v; else if(k.startsWith('on')) e.addEventListener(k.slice(2),v);
    else if(v===true) e.setAttribute(k,''); else if(v!==false && v!=null) e.setAttribute(k,v);
  }
  for(const k of kids.flat()) if(k!=null && k!==false) e.append(k.nodeType?k:document.createTextNode(k));
  return e;
}
const teamName = id => (S.teams.find(t=>t.id===id)||{}).name || '?';
const sortTeams = () => [...S.teams].sort((a,b)=>a.name.localeCompare(b.name,'fr',{numeric:true}));
const upcoming = () => S.matches.filter(m=>m.match_date>=today()).sort((a,b)=>(a.match_date+a.match_time).localeCompare(b.match_date+b.match_time));
const sigsFor = (mid, role) => S.signups.filter(s=>s.match_id===mid && s.role===role);
const need = (m, role) => role==='table' ? m.needs_table : m.needs_bar;
const myTeams = () => new Set(S.kids.map(c=>c.team_id));
function banner(msg){ $('#banner').replaceChildren(msg? h('div',{class:'banner'},msg):''); }
function modal(content){
  const bg = h('div',{class:'modalbg',onclick:e=>{ if(e.target===bg) close(); }});
  const close = () => bg.remove();
  bg.append(h('div',{class:'modal'}, content(close)));
  $('#modalHost').append(bg);
}
function confirmBtn(label, onOk, cls='btn danger sm'){
  let armed=false, t;
  const b = h('button',{class:cls, onclick:()=>{
    if(!armed){ armed=true; b.textContent='Confirmer ?'; t=setTimeout(()=>{armed=false;b.textContent=label;},3000); }
    else { clearTimeout(t); armed=false; b.textContent=label; onOk(); }
  }}, label); return b;
}
const check = (res, msg) => { if(res.error){ console.error(res.error); banner(msg||res.error.message); return false; } banner(''); return true; };

/* ---------- données ---------- */
async function load(){
  const [t,m,s,p,c,k] = await Promise.all([
    sb.from('teams').select('*'),
    sb.from('matches').select('*').gte('match_date', today()),
    sb.from('signups').select('id,match_id,role,parent_id,child_id,profiles(parent_name),children(name,team_id)'),
    sb.from('profiles').select('*').eq('id',S.uid).maybeSingle(),
    sb.from('children').select('*').eq('parent_id',S.uid),
    sb.from('club_settings').select('join_code').maybeSingle() // visible des seuls admins
  ]);
  for(const r of [t,m,s,p,c,k]) if(r.error){ banner('Erreur de lecture : '+r.error.message); return; }
  S.teams=t.data; S.matches=m.data; S.signups=s.data; S.me=p.data; S.kids=c.data; S.admin=!!(p.data&&p.data.is_admin); S.code=k.data?k.data.join_code:null;
  if(!S.filter) S.filter = S.kids.length ? 'mine' : 'all';
  render();
}
let tm; const reloadSoon = () => { clearTimeout(tm); tm=setTimeout(load,250); };

/* ---------- profil ---------- */
function openProfile(after){
  const kids = S.kids.length ? S.kids.map(c=>({...c})) : [{name:'', team_id:''}];
  modal(close=>{
    const parent = h('input',{value:S.me?S.me.parent_name:'', placeholder:'Ex. Sophie'});
    const code = S.me ? null : h('input',{placeholder:'Reçu dans votre groupe WhatsApp', autocapitalize:'characters', autocomplete:'off'});
    const list = h('div');
    const draw = () => list.replaceChildren(...kids.map((k,i)=>{
      const n = h('input',{value:k.name, placeholder:'Prénom de l\'enfant', oninput:e=>k.name=e.target.value});
      const sel = h('select',{onchange:e=>k.team_id=e.target.value},
        h('option',{value:''},'— Équipe —'), ...sortTeams().map(t=>h('option',{value:t.id, selected:t.id===k.team_id},t.name)));
      return h('div',{class:'row mt'}, h('div',null,n), h('div',null,sel),
        kids.length>1 ? h('button',{class:'btn sec sm',onclick:()=>{kids.splice(i,1);draw();}},'✕') : null);
    }));
    draw();
    const err = h('div',{class:'sub',style:'color:var(--warn)'});
    return [
      h('h2',null,'Mon profil'),
      h('div',{class:'sub'},'Une seule fois : votre prénom et vos enfants avec leur équipe. Sans enfant au club (admin), le prénom suffit.'),
      h('label',null,'Votre prénom (parent)'), parent,
      code ? h('label',null,'Code club') : null, code,
      h('label',null,'Enfant(s)'), list,
      h('button',{class:'btn sec sm mt',onclick:()=>{kids.push({name:'',team_id:''});draw();}},'+ Ajouter un enfant'),
      err,
      h('div',{class:'spread mt'}, h('button',{class:'btn sec',onclick:close},'Annuler'),
        h('button',{class:'btn',onclick:async()=>{
          const ch = kids.filter(k=>k.name.trim()||k.team_id);
          if(!parent.value.trim()||ch.some(k=>!k.name.trim()||!k.team_id)){ err.textContent='Indiquez votre prénom, et pour chaque enfant son prénom et son équipe.'; return; }
          const name = parent.value.trim();
          if(!S.me && !code.value.trim()){ err.textContent='Indiquez le code club.'; return; }
          // pas d'upsert : il exige le droit de modifier la colonne id, que schema.sql n'accorde pas
          let r = S.me ? await sb.from('profiles').update({parent_name:name}).eq('id',S.uid)
                       : await sb.rpc('join_club',{p_code:code.value, p_name:name});
          if(r.error){ err.textContent=/code invalide/.test(r.error.message) ? 'Code club incorrect. Demandez-le à votre club.' : r.error.message; return; }
          S.me = {...S.me, id:S.uid, parent_name:name};
          const keep = new Set(ch.filter(k=>k.id).map(k=>k.id));
          for(const old of S.kids) if(!keep.has(old.id)){ r = await sb.from('children').delete().eq('id',old.id); if(r.error){ err.textContent=r.error.message; return; } }
          for(const k of ch){
            r = k.id ? await sb.from('children').update({name:k.name.trim(), team_id:k.team_id}).eq('id',k.id)
                     : await sb.from('children').insert({parent_id:S.uid, name:k.name.trim(), team_id:k.team_id});
            if(r.error){ err.textContent=r.error.message; return; }
          }
          close(); await load(); if(after && S.kids.length) after();
        }},'Enregistrer'))
    ];
  });
}

/* ---------- inscription ---------- */
function startSignup(m, role){
  if(!S.me || !S.kids.length){ openProfile(()=>startSignup(m, role)); return; }
  const go = async child => {
    const r = await sb.from('signups').insert({match_id:m.id, role, parent_id:S.uid, child_id:child.id});
    if(r.error) banner(/complet/.test(r.error.message) ? 'Cette place vient d\'être prise.' : r.error.message);
    else banner('');
    load();
  };
  if(S.kids.length===1) return go(S.kids[0]);
  modal(close=>[h('h2',null,'Pour quel enfant ?'),
    ...S.kids.map(k=>h('button',{class:'btn mt',style:'display:block;width:100%',onclick:()=>{close();go(k);}}, k.name+' ('+teamName(k.team_id)+')'))]);
}
const cancelSignup = async s => { check(await sb.from('signups').delete().eq('id',s.id)); load(); };

/* ---------- vues ---------- */
function tabs(){
  const t = [['matches','Matchs'],['mine','Mes inscriptions']]; if(S.admin) t.push(['admin','Admin']);
  $('#tabs').replaceChildren(...t.map(([k,l])=>h('button',{class:S.tab===k?'on':'',onclick:()=>{S.tab=k;render();}},l)));
}
function matchCard(m){
  const miss = ROLES.reduce((n,r)=>n+Math.max(0,need(m,r.k)-sigsFor(m.id,r.k).length),0);
  return h('div',{class:'card'},
    h('div',{class:'spread'}, h('div',null, h('h3',null, teamName(m.team_id)+' – '+m.opponent), h('div',{class:'sub'}, fmtDate(m.match_date)+' · '+hhmm(m.match_time))),
      miss ? h('span',{class:'pill free'}, miss+' place'+(miss>1?'s':'')+' libre'+(miss>1?'s':'')) : h('span',{class:'pill'},'Complet ✓')),
    ROLES.map(r=>{
      const n = need(m,r.k); if(!n) return null;
      const sg = sigsFor(m.id,r.k), mine = sg.some(s=>s.parent_id===S.uid);
      return h('div',{class:'role'}, h('b',null, r.icon+' '+r.label+' ('+sg.length+'/'+n+')'),
        h('div',{class:'people'},
          sg.map(s=>h('span',{class:'pill'}, ((s.profiles||{}).parent_name||'?')+' · '+((s.children||{}).name||'?'),
            (s.parent_id===S.uid||S.admin) ? h('button',{title:'Annuler',onclick:()=>cancelSignup(s)},'✕') : null)),
          Array.from({length:Math.max(0,n-sg.length)},()=>h('span',{class:'pill free'},'libre'))),
        (!mine && sg.length<n) ? h('button',{class:'btn sm',onclick:()=>startSignup(m,r.k)},'Je m\'inscris') : null);
    }));
}
function viewMatches(el){
  if(!S.me){ el.append(h('div',{class:'card'}, h('b',null,'Bienvenue 👋'), h('div',{class:'sub'},'Créez votre profil avec le code club (reçu dans votre groupe WhatsApp) pour voir les matchs.'),
    h('button',{class:'btn mt',onclick:()=>openProfile()},'Créer mon profil'))); return; }
  const chips = h('div',{class:'chips'});
  const opts = [['all','Toutes les équipes']]; if(S.kids.length) opts.unshift(['mine','Mes enfants']);
  sortTeams().forEach(t=>opts.push([t.id,t.name]));
  if(S.filter==='mine' && !S.kids.length) S.filter='all';
  opts.forEach(([k,l])=>chips.append(h('button',{class:'chip'+(S.filter===k?' on':''),onclick:()=>{S.filter=k;render();}},l)));
  el.append(chips);
  if(!S.kids.length) el.append(h('div',{class:'card'}, h('b',null,'Bienvenue 👋'), h('div',{class:'sub'},'Ajoutez votre enfant pour vous inscrire aux matchs.'),
    h('button',{class:'btn mt',onclick:()=>openProfile()},'Ajouter mon enfant')));
  let ms = upcoming();
  if(S.filter==='mine'){ const ts=myTeams(); ms=ms.filter(m=>ts.has(m.team_id)); }
  else if(S.filter!=='all') ms=ms.filter(m=>m.team_id===S.filter);
  if(!ms.length) el.append(h('div',{class:'empty'},'Aucun match à venir pour ce filtre.'));
  ms.forEach(m=>el.append(matchCard(m)));
}
function viewMine(el){
  const mine = S.signups.filter(s=>s.parent_id===S.uid).map(s=>({s,m:S.matches.find(m=>m.id===s.match_id)})).filter(x=>x.m)
    .sort((a,b)=>(a.m.match_date+a.m.match_time).localeCompare(b.m.match_date+b.m.match_time));
  if(!mine.length) el.append(h('div',{class:'empty'},'Aucune inscription à venir.'));
  mine.forEach(({s,m})=>el.append(h('div',{class:'card spread'},
    h('div',null,h('b',null,(ROLES.find(r=>r.k===s.role)||{}).label), h('div',{class:'sub'}, fmtDate(m.match_date)+' '+hhmm(m.match_time)+' · '+teamName(m.team_id)+' – '+m.opponent+' · pour '+((s.children||{}).name||''))),
    confirmBtn('Annuler',()=>cancelSignup(s)))));
}

/* ---------- admin ---------- */
function whatsappText(teamId){
  const lines=[];
  upcoming().filter(m=>!teamId||m.team_id===teamId).forEach(m=>{
    const parts = ROLES.map(r=>{const k=Math.max(0,need(m,r.k)-sigsFor(m.id,r.k).length); return k?r.label+' : '+k+' place'+(k>1?'s':''):null;}).filter(Boolean);
    if(parts.length) lines.push('• '+fmtDate(m.match_date)+' '+hhmm(m.match_time)+' – '+teamName(m.team_id)+' vs '+m.opponent+'\n   '+parts.join(' / '));
  });
  if(!lines.length) return 'Tous les matchs à venir sont complets 🎉';
  return '🏀 Bénévoles recherchés !\n\n'+lines.join('\n')+'\n\nMerci de vous inscrire sur : '+location.origin+location.pathname+' 🙏'+(S.code?'\nPremière inscription ? Code club : '+S.code:'');
}
const A = {};
async function ensureTeam(name){
  const ex = S.teams.find(t=>t.name.toLowerCase()===name.toLowerCase()); if(ex) return ex.id;
  const r = await sb.from('teams').insert({name}).select().single();
  if(!check(r)) return null; S.teams.push(r.data); return r.data.id;
}
async function saveMatch(m){
  return check(await sb.from('matches').upsert(m,{onConflict:'team_id,match_date,match_time,opponent',ignoreDuplicates:true}));
}
function parseFFBB(text, club){
  const out=[]; const c=club.toLowerCase(); if(!c) return out;
  for(const line of text.split(/\n/)){
    const dm=line.match(/(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})/); if(!dm) continue;
    let y=+dm[3]; if(y<100) y+=2000;
    const date=y+'-'+String(dm[2]).padStart(2,'0')+'-'+String(dm[1]).padStart(2,'0');
    const tm=line.replace(dm[0],' ').match(/(\d{1,2})\s*[h:H]\s*(\d{2})/);
    const time=tm? String(tm[1]).padStart(2,'0')+':'+tm[2] : '00:00';
    let cells=line.split(/\t|;/); if(cells.length<3) cells=line.split(/\s{2,}|,/);
    cells=cells.map(x=>x.trim().replace(/^"|"$/g,'')).filter(x=>x.length>2 && !/^[\d\/.:\s hH-]+$/.test(x) && !/(\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4})/.test(x));
    let j=-1; cells.forEach((x,i)=>{ if(x.toLowerCase().includes(c)) j=i; });
    if(j<0 || j+1>=cells.length) continue;
    out.push({date,time,team:cells[j],opponent:cells[j+1],on:true});
  }
  return out;
}
const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map(n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
function buildAdmin(){
  const root = h('div');
  const tn = h('input',{placeholder:'Ex. U11 Masculins'});
  A.teamsList = h('div');
  root.append(h('details',{open:true}, h('summary',null,'1. Équipes'),
    h('div',{class:'card'}, h('div',{class:'row'}, h('div',null,tn), h('button',{class:'btn',onclick:async()=>{
      const n=tn.value.trim(); if(!n) return; if(await ensureTeam(n)){ tn.value=''; load(); }
    }},'Ajouter')), A.teamsList)));
  const f = {team:h('select'), date:h('input',{type:'date'}), time:h('input',{type:'time',value:'14:00'}), opp:h('input',{placeholder:'Adversaire'}),
    t:h('input',{type:'number',min:0,max:8,value:2}), b:h('input',{type:'number',min:0,max:8,value:2})};
  A.teamSel=f.team;
  root.append(h('details',null, h('summary',null,'2. Ajouter un match à domicile'), h('div',{class:'card'},
    h('div',{class:'row'}, h('div',null,h('label',null,'Équipe'),f.team), h('div',null,h('label',null,'Adversaire'),f.opp)),
    h('div',{class:'row'}, h('div',null,h('label',null,'Date'),f.date), h('div',null,h('label',null,'Heure'),f.time),
      h('div',null,h('label',null,'Places table'),f.t), h('div',null,h('label',null,'Places bar'),f.b)),
    h('button',{class:'btn mt',onclick:async()=>{
      if(!f.team.value||!f.date.value||!f.opp.value.trim()) return;
      if(await saveMatch({team_id:f.team.value,match_date:f.date.value,match_time:f.time.value||'00:00',opponent:f.opp.value.trim(),needs_table:+f.t.value,needs_bar:+f.b.value})){ f.opp.value=''; load(); }
    }},'Ajouter le match'))));
  const club = h('input',{placeholder:'Nom du club tel qu\'écrit sur la FFBB', value:localStorage.getItem('club')||CONFIG.CLUB_NAME});
  const ta = h('textarea',{placeholder:'Collez ici les lignes du calendrier FFBB (copiées depuis FBI / ffbb.com, ou export Excel/CSV)…'});
  const prev = h('div'); let parsed=[];
  root.append(h('details',null, h('summary',null,'3. Importer le calendrier FFBB'), h('div',{class:'card'},
    h('div',{class:'sub'},'Copiez les lignes du calendrier de vos équipes. Seuls les matchs où votre club reçoit sont gardés ; les doublons sont ignorés.'),
    h('label',null,'Nom du club'), club, h('label',null,'Calendrier'), ta,
    h('button',{class:'btn sec mt',onclick:()=>{
      localStorage.setItem('club',club.value.trim());
      parsed = parseFFBB(ta.value, club.value.trim());
      prev.replaceChildren(parsed.length ? h('div',null, h('table',null, h('tr',null,h('th',null,''),h('th',null,'Date'),h('th',null,'Équipe'),h('th',null,'Adversaire')),
          parsed.map(p=>h('tr',null,h('td',null,h('input',{type:'checkbox',checked:true,onchange:e=>p.on=e.target.checked})),h('td',null,fmtDate(p.date)+' '+p.time),h('td',null,p.team),h('td',null,p.opponent)))),
          h('button',{class:'btn mt',onclick:async()=>{
            let n=0; for(const p of parsed.filter(p=>p.on)){ const tid=await ensureTeam(p.team); if(tid && await saveMatch({team_id:tid,match_date:p.date,match_time:p.time,opponent:p.opponent})) n++; }
            prev.replaceChildren(h('div',{class:'sub'},n+' match(s) traité(s) ✓')); ta.value=''; load();
          }},'Importer la sélection'))
        : h('div',{class:'sub mt'},'Aucun match à domicile reconnu. Vérifiez le nom du club et le format (date jj/mm/aaaa, heure 14h30 ou 14:30).'));
    }},'Analyser'), prev)));
  A.matchList = h('div');
  root.append(h('details',{open:true}, h('summary',null,'4. Matchs et besoins'), A.matchList));
  A.wSel = h('select'); const wta = h('textarea',{readonly:true,style:'min-height:150px'}); const wmsg=h('span',{class:'sub'});
  A.wGen = ()=>{ wta.value = whatsappText(A.wSel.value); wmsg.textContent=''; };
  A.wSel.addEventListener('change',A.wGen);
  root.append(h('details',null, h('summary',null,'5. Message de relance WhatsApp'), h('div',{class:'card'},
    h('label',null,'Équipe'), A.wSel, h('label',null,'Message'), wta,
    h('div',{class:'row mt'}, h('button',{class:'btn',onclick:()=>{A.wGen(); navigator.clipboard.writeText(wta.value).then(()=>wmsg.textContent='Copié ✓').catch(()=>{wta.select();wmsg.textContent='Sélectionné : faites copier.';});}},'Générer et copier'), wmsg))));
  A.code = h('b');
  root.append(h('details',null, h('summary',null,'6. Code club'), h('div',{class:'card'},
    h('div',{class:'sub'},'Demandé à chaque parent à la création de son profil. Le changer n\'exclut pas les comptes déjà inscrits.'),
    h('div',{class:'spread mt'}, A.code, confirmBtn('Changer le code', async()=>{
      if(check(await sb.from('club_settings').update({join_code:newCode()}).eq('id',true))) load();
    }, 'btn sec sm')))));
  A.root=root; return root;
}
function refreshAdmin(){
  A.code.textContent = S.code || '';
  A.teamsList.replaceChildren(...sortTeams().map(t=>h('div',{class:'spread mt'}, t.name,
    confirmBtn('Supprimer',async()=>{ if(check(await sb.from('teams').delete().eq('id',t.id),'Impossible : des enfants ou des matchs utilisent cette équipe.')) load(); }))));
  const cur=A.teamSel.value; A.teamSel.replaceChildren(...sortTeams().map(t=>h('option',{value:t.id},t.name))); if(cur) A.teamSel.value=cur;
  const wc=A.wSel.value; A.wSel.replaceChildren(h('option',{value:''},'Toutes'),...sortTeams().map(t=>h('option',{value:t.id},t.name))); A.wSel.value=wc;
  A.wGen();
  const ms=upcoming();
  A.matchList.replaceChildren(...(ms.length?ms.map(m=>h('div',{class:'card'},
    h('div',{class:'spread'}, h('div',null,h('b',null,teamName(m.team_id)+' – '+m.opponent),h('div',{class:'sub'},fmtDate(m.match_date)+' '+hhmm(m.match_time))),
      confirmBtn('Supprimer',async()=>{ if(check(await sb.from('matches').delete().eq('id',m.id))) load(); })),
    h('div',{class:'row mt'}, ROLES.map(r=>h('div',null,h('label',null,'Places '+r.label.toLowerCase()),
      h('input',{type:'number',min:0,max:8,value:need(m,r.k),onchange:async e=>{ check(await sb.from('matches').update({['needs_'+r.k]:Math.max(0,Math.min(8,+e.target.value||0))}).eq('id',m.id)); load(); }}))))
  )):[h('div',{class:'empty'},'Aucun match.')]));
}

/* ---------- rendu ---------- */
function render(){
  tabs(); const el=h('div');
  if(S.tab==='matches') viewMatches(el); else if(S.tab==='mine') viewMine(el);
  else if(S.tab==='admin' && S.admin){ if(!A.root) buildAdmin(); el.append(A.root); refreshAdmin(); }
  $('#view').replaceChildren(el);
}

/* ---------- connexion ---------- */
function authScreen(){
  $('#tabs').replaceChildren(); $('#profBtn').hidden=true; $('#outBtn').hidden=true;
  let signup=false;
  const mail=h('input',{type:'email',placeholder:'email@exemple.ch',autocomplete:'email',style:'width:100%'});
  const pw=h('input',{type:'password',placeholder:'Mot de passe (6 caractères min.)',autocomplete:'current-password',style:'width:100%'});
  const msg=h('div',{class:'sub mt'});
  const title=h('h2'), go=h('button',{class:'btn mt',style:'width:100%'}), sw=h('button',{class:'btn sec sm mt'});
  const draw=()=>{ title.textContent=signup?'Créer mon compte':'Connexion'; go.textContent=signup?'Créer mon compte':'Se connecter'; sw.textContent=signup?'J\'ai déjà un compte':'Première visite ? Créer un compte'; };
  draw(); sw.onclick=()=>{signup=!signup;draw();};
  go.onclick=async()=>{
    msg.textContent='…';
    const r = signup ? await sb.auth.signUp({email:mail.value.trim(),password:pw.value}) : await sb.auth.signInWithPassword({email:mail.value.trim(),password:pw.value});
    if(r.error){ msg.textContent=r.error.message; return; }
    if(signup && !r.data.session) msg.textContent='Compte créé. Confirmez via l\'e-mail reçu, puis connectez-vous.';
  };
  $('#view').replaceChildren(h('div',{id:'auth',class:'card'},title,h('label',null,'E-mail'),mail,h('label',null,'Mot de passe'),pw,go,sw,msg));
}
async function boot(session){
  if(!session){ S.uid=null; authScreen(); return; }
  if(S.uid!==session.user.id){ S.tab='matches'; S.filter=null; } // autre compte sur le même appareil : repartir de zéro
  S.uid=session.user.id; $('#profBtn').hidden=false; $('#outBtn').hidden=false;
  await load();
}
(function init(){
  $('#club').textContent=CONFIG.CLUB_NAME; document.title='Bénévoles – '+CONFIG.CLUB_NAME;
  $('#profBtn').onclick=()=>openProfile(); $('#outBtn').onclick=()=>sb.auth.signOut();
  if(CONFIG.SUPABASE_URL.includes('VOTRE')){ $('#view').replaceChildren(h('div',{class:'banner'},'Renseignez config.js (voir README).')); return; }
  let first=true;
  sb.auth.onAuthStateChange((ev,session)=>{
    if(ev==='TOKEN_REFRESHED') return;
    if(session && !first && S.uid===session.user.id) return;
    first=false; boot(session);
  });
  sb.channel('club').on('postgres_changes',{event:'*',schema:'public'},()=>{ if(S.uid) reloadSoon(); }).subscribe();
})();
