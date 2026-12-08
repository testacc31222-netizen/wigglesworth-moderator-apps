let config = null;
let publicCopyTargets = [];
let account = null;
const BUILD = '20261118a';
const DEFAULT_ABOUT = {
  eyebrow:'About', titleA:'Steward the world', titleB:'we build together.',
  lede:'The best communities are made by people who show up with care, judgment, and imagination. Find the work that feels like yours.',
  featureTitle1:'Make an impact', featureText1:'Help create a safer and better community for everyone.',
  featureTitle2:'Stand with a team', featureText2:'Work alongside dedicated and passionate members.',
  featureTitle3:'Grow your craft', featureText3:'Build valuable skills in moderation and community management.'
};
const DEFAULT_GLOW = { enabled:true, color:'#99d8f5', newText:'NEW', newColor:'#ffd76a' };
function glowConfig(){ return Object.assign({}, DEFAULT_GLOW, config && config.roleGlow ? config.roleGlow : {}); }
function sendDiag(failed){
  try{
    const tag = document.getElementById('buildTag');
    if(tag) tag.textContent = 'build ' + BUILD;
    const hero = document.getElementById('apply');
    const cs = hero ? getComputedStyle(hero) : null;
    fetch('/api/clientlog',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({ build: BUILD,
        hero: !!(hero && cs && cs.display !== 'none' && hero.getBoundingClientRect().height > 40),
        gated: false,
        token: false,
        failed: !!failed })}).catch(()=>{});
  }catch{}
}
let currentTypeId = null;
let applicationStep = 0;
let unlocked = sessionStorage.getItem('mod_edit_code') ? true : false;
let editCode = sessionStorage.getItem('mod_edit_code') || '';
let selectedDecor = null;
let dragState = null;
let inlineDataUrl = '';
let adminCache = [];
let staffSession = null;

const $ = id => document.getElementById(id);
function appName(id, scope){ return scope ? id + '_' + scope : id; }
function appEl(id, scope){ return $(appName(id, scope)); }
function esc(s){ return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function busyOn(btn, text){
  if(!btn || btn.disabled) return ()=>{};
  const o = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>' + esc(text || 'Working…');
  return ()=>{ btn.disabled = false; btn.innerHTML = o; };
}
function hi(v, q){
  const s = esc(v == null ? '' : String(v));
  q = (q || '').trim();
  if(!q) return s;
  try{ return s.replace(new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<mark>$1</mark>'); }
  catch{ return s; }
}
function rich(t){ if(!t) return ''; return t.replace(/\n/g,'<br>'); }
function staffName(){ return (sessionStorage.getItem('staff_name') || '').trim(); }
function headers(){ const h = { 'Content-Type':'application/json', 'x-edit-code': editCode }; if(staffName()) h['x-staff'] = staffName(); return h; }
function dispName(s){ return s.username || s.discord || s.appId || 'Applicant'; }
function curType(){ return (config.applicationTypes||[]).find(t=>t.id===currentTypeId) || config.applicationTypes[0]; }
function typeName(id){ const t=(config.applicationTypes||[]).find(x=>x.id===id); return t?t.name:id; }
function safeHex(v, fallback){ return /^#[0-9a-fA-F]{6}$/.test(v || '') ? v : fallback; }
const VIDEO_ORDER_IDS = ['team','game-world','community'];
const VIDEO_ORDER_LABELS = {'game-world':'Gameplay highlights video','community':'Community video','team':'Meet the team'};
let videoOrderDraft = [...VIDEO_ORDER_IDS];
function normalizeVideoOrder(order){
  const out = [];
  if(Array.isArray(order)) for(const id of order){ if(VIDEO_ORDER_IDS.includes(id) && !out.includes(id)) out.push(id); }
  for(const id of VIDEO_ORDER_IDS) if(!out.includes(id)) out.push(id);
  return out;
}
function applyVideoOrder(order){
  const hero = document.getElementById('apply');
  const intro = document.querySelector('.journey-config');
  const anchor = (intro && hero && intro.parentNode && hero.parentNode === intro.parentNode) ? intro : hero;
  if(!anchor || !anchor.parentNode) return;
  let cursor = anchor;
  normalizeVideoOrder(order).forEach(id => {
    const el = document.getElementById(id);
    if(el && el.parentNode){ cursor.after(el); cursor = el; }
  });
}
function renderVideoOrderEditor(){
  const list = $('videoOrderList');
  if(!list) return;
  list.innerHTML = '';
  videoOrderDraft.forEach((id, i) => {
    const row = document.createElement('div');
    row.className = 'team-editor-row';
    const label = document.createElement('span');
    label.textContent = (i + 1) + '. ' + (VIDEO_ORDER_LABELS[id] || id);
    const up = document.createElement('button');
    up.type = 'button'; up.className = 'btn-small'; up.textContent = '↑'; up.title = 'Move up'; up.disabled = i === 0;
    up.addEventListener('click', () => moveVideoSection(i, -1));
    const down = document.createElement('button');
    down.type = 'button'; down.className = 'btn-small'; down.textContent = '↓'; down.title = 'Move down'; down.disabled = i === videoOrderDraft.length - 1;
    down.addEventListener('click', () => moveVideoSection(i, 1));
    row.append(label, up, down);
    list.append(row);
  });
}
function moveVideoSection(i, delta){
  const j = i + delta;
  if(j < 0 || j >= videoOrderDraft.length) return;
  [videoOrderDraft[i], videoOrderDraft[j]] = [videoOrderDraft[j], videoOrderDraft[i]];
  renderVideoOrderEditor();
  applyVideoOrder(videoOrderDraft);
}

async function fetchConfig(){
  setStage(35, 'Contacting HQ…');
  for(let attempt = 1; attempt <= 8; attempt++){
    try{
      const ctrl = new AbortController();
      const to = setTimeout(()=>ctrl.abort(), 12000);
      const r = await fetch('/api/config', { signal: ctrl.signal });
      clearTimeout(to);
      if(!r.ok) throw new Error('bad status ' + r.status);
      config = await r.json();
      if(!config || !Array.isArray(config.applicationTypes) || !config.applicationTypes.length) throw new Error('bad shape');
      config.copy = config.copy && typeof config.copy === 'object' ? config.copy : {};
      if(!publicCopyTargets.length && window.SiteCopy) publicCopyTargets = window.SiteCopy.prepare([document.querySelector('#topnav'), document.querySelector('.container .main'), document.querySelector('footer')], 'home');
      await loadAccountCopyTargets();
      registerCopyDesignTargets();
      break;
    }catch(e){
      if(attempt >= 8){ showLoadError(); throw e; }
      setStage(35, 'Still waking the server… (try ' + attempt + '/8)');
      await new Promise(res=>setTimeout(res, 1500));
    }
  }
  if(!Array.isArray(config.decor)) config.decor = [];
  if(!Array.isArray(config.faq)) config.faq = [];
  config.about = Object.assign({}, DEFAULT_ABOUT, config.about || {});
  config.roleGlow = glowConfig();
  if(!Array.isArray(config.applicationTypes) || !config.applicationTypes.length){
    try{
      const n = parseInt(sessionStorage.getItem('cfg_reload') || '0');
      if(n >= 2){ showLoadError(); throw new Error('bad config'); }
      sessionStorage.setItem('cfg_reload', String(n + 1));
    }catch{ throw new Error('bad config'); }
    location.reload();
    return;
  }
  try{ sessionStorage.removeItem('cfg_reload'); }catch{}
  if(!currentTypeId || !config.applicationTypes.some(t=>t.id===currentTypeId))
    currentTypeId = config.applicationTypes.some(t=>t.id==='moderator') ? 'moderator' : config.applicationTypes[0].id;
  setStage(70, 'Loading roles…');
  applyConfig();
  window.__booted = true;
  setTimeout(()=>sendDiag(false), 2500);
  setStage(92, 'Polishing pixels…');
}
function applyConfig(){
  if(window.StaffProfiles) window.StaffProfiles.render();
  videoOrderDraft = normalizeVideoOrder(config.videoOrder);
  applyVideoOrder(videoOrderDraft);
  renderVideoOrderEditor();
  document.documentElement.style.setProperty('--amber', config.accent || '#A62C35');
  document.body.style.backgroundColor = config.bg || '';
  document.body.style.backgroundImage = config.backgroundImage ? `url("${config.backgroundImage}")` : '';
  document.body.style.backgroundSize = config.backgroundImage ? 'cover' : '';
  document.body.style.backgroundAttachment = 'fixed';
  $('appTitle').textContent = config.title;
  document.title = config.title;
  $('appSubtitle').textContent = config.subtitle || '';
  $('appRules').textContent = config.rules || '';
  $('appRules').style.display = config.rules ? 'block' : 'none';
  $('bottomText').innerHTML = rich(config.bottomText);
  const ab = $('announceBar');
  if(ab){
    const msg = config.announcement || '';
    const enabled = config.announcementEnabled !== false;
    const tone = ['open','info','important','celebrate'].includes(config.announcementTone) ? config.announcementTone : 'open';
    ab.dataset.tone = tone;
    const m = $('announceMessage'); if(m) m.textContent = msg;
    const link = $('announceLink');
    if(link){
      const href = config.announcementLink || '';
      const label = config.announcementLinkText || '';
      if(href && label){ link.href = href; link.textContent = label + ' ↗'; link.hidden = false; }
      else { link.hidden = true; }
    }
    ab.style.display = (msg && enabled) ? 'flex' : 'none';
  }
  const bi = $('bannerImg');
  if(config.showBanner === true && config.bannerImage){ bi.src = config.bannerImage; bi.style.display='block'; } else bi.style.display='none';
  const li = $('logoImg');
  if(config.logoImage){ li.src = config.logoImage; li.style.display='block'; } else li.style.display='none';
  $('topText').innerHTML = rich(config.topText);
  if(window.SiteCopy) window.SiteCopy.apply(publicCopyTargets, config.copy);
  const about = Object.assign({}, DEFAULT_ABOUT, config.about || {});
  // Refresh legacy default marketing copy without overwriting saved staff edits.
  const publicAbout = { ...about };
  const refreshedAbout = {
    titleA:'Join the Wigglesworth',
    titleB:about.titleA === DEFAULT_ABOUT.titleA ? 'team' : '',
    lede:'Help make Wigglesworth a better place to play.',
    featureTitle1:'Support the community',
    featureTitle2:'Create experiences',
    featureTitle3:'Make an impact',
  };
  Object.keys(refreshedAbout).forEach(k=>{
    if(about[k] === DEFAULT_ABOUT[k]) publicAbout[k] = refreshedAbout[k];
  });
  Object.keys(DEFAULT_ABOUT).forEach(k=>{
    const el=$('about'+k[0].toUpperCase()+k.slice(1));
    if(!el) return;
    el.textContent=publicAbout[k];
    if(/^featureText/.test(k)) el.classList.toggle('portal-custom-description', about[k] !== DEFAULT_ABOUT[k]);
  });
  renderCountdown(); renderFaq(); renderTypeCards(); renderApprovedPublic(); renderDecor(); applyLayout();
  try{
    const hero = $('apply');
    if(hero && !hero.style.display && getComputedStyle(hero).display === 'none'){
      const w = $('abWarn');
      if(w){ w.style.display = 'block';
        w.innerHTML = `<div class="eyebrow">Heads up</div><h3 style="margin:4px 0 6px">An adblocker is hiding this site</h3><p class="hint">Parts of this page are invisible right now. Whitelist this site in your adblocker (or turn it off here) and reload.</p>`;
      }
    }
  }catch{}
  if (curType() && $('applyCard').style.display === 'block') fillRoleHeader(curType());
  if(unlocked) showEditor(false);
}
function renderFaq(){
  const card = $('faq'), list = $('faqList');
  const items = (config.faq || []).filter(f => f.q || f.a);
  if(!items.length){ card.style.display = 'none'; return; }
  card.style.display = ''; list.innerHTML = '';
  items.forEach(f=>{
    const d = document.createElement('details'); d.className = 'faq-item';
    const b = document.createElement('summary'); b.textContent = f.q;
    const s = document.createElement('p'); s.textContent = f.a;
    d.append(b, s); list.appendChild(d);
  });
}
function renderFaqEditor(){
  const w = $('faqEditor'); w.innerHTML = '';
  (config.faq || []).forEach((f, i)=>{
    const d = document.createElement('div'); d.className = 'q-item';
    d.innerHTML = `<strong>F${i + 1}</strong>
      <div class="row"><button class="btn-small" onclick="delFaq(${i})">Delete</button></div>
      <label>Question</label><input value="${esc(f.q)}" oninput="config.faq[${i}].q=this.value">
      <label>Answer</label><textarea rows="2" oninput="config.faq[${i}].a=this.value">${esc(f.a)}</textarea>`;
    w.appendChild(d);
  });
}
let accountCopyLoaded = false;
async function loadAccountCopyTargets(){
  if(accountCopyLoaded || !window.SiteCopy) return;
  try{
    const r = await fetch('/signin.html', {cache:'no-store'});
    if(!r.ok) return;
    const doc = new DOMParser().parseFromString(await r.text(),'text/html');
    const targets = window.SiteCopy.prepare([
      doc.querySelector('main.account-shell'), doc.querySelector('footer'), doc.querySelector('header.top')
    ], 'account');
    targets.forEach(t=>{ t.label='Account · '+t.label; });
    publicCopyTargets.push(...targets, ...window.SiteCopy.dynamicCatalog());
    accountCopyLoaded = true;
  }catch{}
}
function renderPublicCopyEditor(){
  const w=$('publicCopyEditor'); if(!w) return;
  w.innerHTML='';
  publicCopyTargets.forEach(t=>{
    const value = Object.prototype.hasOwnProperty.call(config.copy||{},t.key) ? config.copy[t.key] : t.value;
    const row=document.createElement('div'); row.className='copy-editor-item';
    row.dataset.copyLabel=t.label.toLowerCase();
    const label=document.createElement('label'); label.htmlFor='copy_'+t.key; label.textContent=t.kind==='placeholder'?'Placeholder · '+t.label:t.label;
    const field=document.createElement(value.length>90?'textarea':'input');
    field.id='copy_'+t.key; field.value=value; field.setAttribute('aria-label',label.textContent);
    if(field.tagName==='TEXTAREA') field.rows=2;
    field.addEventListener('input',markDirty);
    row.append(label,field); w.appendChild(row);
  });
  const search=$('copySearch');
  if(search) search.oninput=()=>{
    const q=search.value.trim().toLowerCase();
    w.querySelectorAll('.copy-editor-item').forEach(row=>{ row.hidden=!!q&&!row.dataset.copyLabel.includes(q); });
  };
}
function addFaq(){ config.faq.push({ q: 'New question?', a: '' }); markDirty(); renderFaqEditor(); }
function delFaq(i){ if(!confirm('Delete this FAQ item?')) return; config.faq.splice(i, 1); markDirty(); renderFaqEditor(); }
let cdTimer = null;
function isoToLocal(iso){
  const d = new Date(iso); if(isNaN(d)) return '';
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function localToIso(v){ const d = new Date(v); return isNaN(d) ? '' : d.toISOString(); }
const MST_OFFSET_MS = -7 * 60 * 60 * 1000;
function toMST(iso){ const d = new Date(iso); if(isNaN(d)) return null; return new Date(d.getTime() + MST_OFFSET_MS); }
function mstDateStr(iso){ const d = toMST(iso); if(!d) return ''; const p=n=>String(n).padStart(2,'0'); return d.getUTCFullYear()+'-'+p(d.getUTCMonth()+1)+'-'+p(d.getUTCDate()); }
function fmtMST(iso){ const d = toMST(iso); if(!d) return (iso||'').slice(0,16).replace('T',' '); const p=n=>String(n).padStart(2,'0'); return d.getUTCFullYear()+'-'+p(d.getUTCMonth()+1)+'-'+p(d.getUTCDate())+' '+p(d.getUTCHours())+':'+p(d.getUTCMinutes())+' MST'; }
function renderCountdown(){
  const c = config.countdown || {};
  const card = $('countCard');
  const t = Date.parse(c.target || '');
  const pad = n => String(n).padStart(2, '0');
  const endWrap = $('cdEnd');
  const endFrame = $('cdEndFrame');
  const endVideo = $('cdEndVideo');
  const amb = $('cdAmbience');
  const ytUrl = v => /^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(String(v || ''));
  function renderEndState(live){
    const v = String(c.endVideo || '').trim();
    if(endWrap) endWrap.hidden = live;
    if(endFrame){
      const yt = ytUrl(v);
      endFrame.hidden = live || !v;
      if(v && !yt) endFrame.removeAttribute('src');
      if(v && yt){ const m = v.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{6,})/); endFrame.src = 'https://www.youtube.com/embed/' + (m ? m[1] : '') + '?autoplay=1&muted=1'; }
    }
    if(endVideo){
      const yt = ytUrl(v);
      endVideo.hidden = live || yt;
      if(v && !yt){ endVideo.src = v; endVideo.hidden = false; endVideo.play().catch(()=>{}); }
    }
    if(amb){
      const a = String(c.ambience || '').trim();
      if(!live){ amb.removeAttribute('src'); amb.pause(); amb.hidden = true; return; }
      amb.src = a; amb.hidden = false; amb.play().catch(()=>{});
    }
  }
  if(!c.show || !t){ card.style.display = 'none'; if(cdTimer){ clearInterval(cdTimer); cdTimer = null; } renderEndState(false); return; }
  card.style.display = 'block';
  $('cdTitle').textContent = c.title || 'Update drops in';
  const tick = ()=>{
    const ms = t - Date.now();
    const d = Math.floor(ms / 86400000);
    const totalHours = Math.floor(ms / 3600000);
    const h = pad(totalHours % 24);
    const m = pad(Math.floor(ms / 60000) % 60);
    const s = pad(Math.floor(ms / 1000) % 60);
    const vals = { d, h: totalHours, m: Math.floor(ms / 60000), s: Math.floor(ms / 1000) };
    const token = str => String(str || '').replace(/\{(d|h|m|s)\}/g, (_, k) => String(vals[k] ?? ''));
    if(ms > 0){
      $('cdD').textContent = String(d);
      $('cdH').textContent = h;
      $('cdM').textContent = m;
      $('cdS').textContent = s;
      $('cdNote').textContent = token(c.subLine || 'Until {h}h {m}m {s}s left.');
    } else {
      $('cdD').textContent = String(d);
      $('cdH').textContent = h;
      $('cdM').textContent = m;
      $('cdS').textContent = s;
      $('cdNote').textContent = String(c.completedLine || 'The update is live!');
    }
    renderEndState(ms > 0);
    if(ms <= 0){
      if(cdTimer){ clearInterval(cdTimer); cdTimer = null; }
      return;
    }
  };
  tick();
  if(!cdTimer) cdTimer = setInterval(tick, 1000);
}
function renderTypeCards(){
  const w = $('roleCards'); w.innerHTML = '';
  const openN = config.applicationTypes.filter(t=>t.open!==false).length;
  const gc = glowConfig();
  config.applicationTypes.forEach(t=>{
    const b = document.createElement('button');
    const closed = t.open === false;
    const highlighted = t.glow === true && gc.enabled !== false;
    b.type = 'button';
    b.className = 'role-card role-row' + (closed ? ' is-closed' : ' is-open') + (highlighted ? ' has-glow' : '');
    if(highlighted){
      b.style.setProperty('--role-glow-color', safeHex(gc.color, DEFAULT_GLOW.color));
      b.style.setProperty('--role-new-color', safeHex(gc.newColor, DEFAULT_GLOW.newColor));
    }
    b.dataset.roleId = t.id;
    b.disabled = closed;
    b.onclick = ()=>showRoleDetail(t.id);
    b.setAttribute("aria-controls","roleDetail");
    b.setAttribute("aria-expanded","false");
    const emblems = {
      moderator:'M12 3 20 6v6c0 4-4 7-8 9-4-2-8-5-8-9V6ZM8 12l3 3 5-6',
      guide:'M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z',
      content:'M4 5h16v14H4ZM10 9l5 3-5 3Z',
      developer:'m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18'
    };
    const emblemKey = Object.keys(emblems).find(key => `${t.id} ${t.name}`.toLowerCase().includes(key));
    const emblem = document.createElement('span');
    emblem.className = 'role-sigil';
    emblem.setAttribute('aria-hidden','true');
    emblem.innerHTML = `<svg viewBox="0 0 24 24" fill="none"><path d="${emblems[emblemKey] || 'm12 3 9 9-9 9-9-9Z'}"/></svg>`;
    const badge = highlighted ? `<span class="role-new">${esc(String(gc.newText || DEFAULT_GLOW.newText).slice(0,12))}</span>` : '';
    b.innerHTML = `<span class="role-copy"><h4>${esc(t.name)}</h4><p>${esc(t.blurb || (closed ? 'Applications are currently closed.' : 'Help the Wigglesworth community.'))}</p></span><span class="role-row-actions">${badge}<span class="tick">${closed ? 'Closed' : 'Open'}</span>${closed ? '' : '<span class="go">View role <span aria-hidden="true">↗</span></span>'}</span>`;
    w.appendChild(b);
    b.prepend(emblem);
  });
  const roleCount = document.querySelector('.role-count');
  if (roleCount) roleCount.textContent = openN + (openN === 1 ? ' role open' : ' roles open');
  const s0 = dEl('stat0');
  if(s0 && !(config.layout && config.layout.stat0 && config.layout.stat0.text)) {
    s0.innerHTML = `<b>${openN}</b><span>${openN===1?'role':'roles'} open</span>`;
  }
}
function toggleApplyMenu(){
  const m = $('roleMenu');
  m.style.display = m.style.display === 'none' ? 'block' : 'none';
  if (m.style.display === 'block'){ renderTypeCards(); m.scrollIntoView({ behavior:'smooth', block:'start' }); }
}
function showRoleDetail(id){
  const t = config.applicationTypes.find(role=>role.id===id);
  if(!t || t.open===false) return;
  const detail = $('roleDetail');
  $('roleDetailTitle').textContent=t.name;
  $('roleDetailIntro').textContent=t.intro || t.blurb || '';
  $('roleDetailContribution').textContent=t.blurb || t.intro || 'Help the Wigglesworth community.';
  $('roleDetailApply').onclick=()=>pickType(id);
  document.querySelectorAll('#roleCards button').forEach(b=>{
    b.setAttribute('aria-expanded',String(b.dataset.roleId===id));
    b.classList.toggle('role-selected',b.dataset.roleId===id);
  });
  detail.hidden=false;
  detail.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'});
  $('roleDetailTitle').focus({preventScroll:true});
}
function pickType(id, noScroll){
  currentTypeId = id;
  const t = curType();
  if(t.open === false){ alert(t.name + ' applications are currently closed.'); return; }
  document.body.classList.add('application-focus');
  document.body.classList.remove('application-received');
  $('roleMenu').style.display = 'none';
  $('applyCard').style.display = 'block';
  fillRoleHeader(t); renderForm();
  if(!noScroll){ $('applyCard').scrollIntoView({ behavior:'instant', block:'start' }); $('roleName').setAttribute('tabindex','-1'); $('roleName').focus({preventScroll:true}); }
}
function fillRoleHeader(t){
  $('roleKicker').textContent = (t.name || 'Application').toUpperCase() + ' APPLICATION';
  $('roleName').textContent = t.name + ' Application';
  $('roleIntro').textContent = t.intro || '';
  $('successMsg').textContent = t.successMessage || '';
}
async function fetchAccount(){
  try{
    const r = await fetch('/api/account/me', { cache:'no-store' });
    account = r.ok ? await r.json() : null;
  }catch{ account = null; }
}
function questionChapter(q, index){
  const id = String(q.id || '').toLowerCase();
  if(['username','discord','age','timezone'].includes(id) || index < 3) return 'Your place in the community';
  if(['experience','platform','channel','schedule','style','languages','portfolio'].includes(id)) return 'Your experience & craft';
  if(['why','scenario','bugscenario','rulebreak','strikes','reliable'].includes(id)) return 'Your judgment & intent';
  if(id==='teamwork') return 'Your approach to collaboration';
  return index < 4 ? 'Your place in the community' : index < 7 ? 'Your experience & craft' : 'Your judgment & intent';
}
function applicationSections(){ return Array.from(document.querySelectorAll('#modForm .form-section')); }
function setApplicationStep(index, focusHeading){
  const sections = applicationSections();
  if(!sections.length) return;
  const nextIndex = Math.max(0,Math.min(index,sections.length-1));
  if(nextIndex !== applicationStep){
    const error = $('applicationError'); if(error) error.hidden=true;
  }
  applicationStep = nextIndex;
  sections.forEach((section,i)=>{
    section.hidden = i !== applicationStep;
    if(i === applicationStep) section.setAttribute('aria-current','step');
    else section.removeAttribute('aria-current');
  });
  const links = Array.from(document.querySelectorAll('#applicationStepNav .step-link'));
  links.forEach((link,i)=>{
    link.classList.toggle('active',i===applicationStep);
    link.classList.toggle('complete',i<applicationStep && sectionIsComplete(sections[i]));
    if(i===applicationStep) link.setAttribute('aria-current','step');
    else link.removeAttribute('aria-current');
  });
  const previous = document.querySelector('#modForm .step-previous');
  const next = document.querySelector('#modForm .step-next');
  const submit = document.querySelector('#modForm .step-submit');
  const counter = $('applicationStepCounter');
  if(previous) previous.hidden = applicationStep === 0;
  if(next) next.hidden = applicationStep === sections.length-1;
  if(submit) submit.hidden = applicationStep !== sections.length-1;
  if(counter) counter.textContent = 'Step ' + (applicationStep+1) + ' of ' + sections.length;
  updateApplicationProgress();
  if(focusHeading){
    const heading = sections[applicationStep].querySelector('h3');
    if(heading){ heading.setAttribute('tabindex','-1'); heading.focus({preventScroll:true}); }
  }
}
function sectionIsComplete(section){
  if(!section) return false;
  return Array.from(section.querySelectorAll('input[required],textarea[required],select[required]')).every(el=>{
    const value = (el.value||'').trim();
    return !!value && (el.type !== 'email' || /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value));
  });
}
function showApplicationError(message, element){
  const box = $('applicationError');
  if(box){ box.textContent=message; box.hidden=false; }
  if(element){
    element.setAttribute('aria-invalid','true');
    element.addEventListener('input',()=>element.removeAttribute('aria-invalid'),{once:true});
    element.addEventListener('change',()=>element.removeAttribute('aria-invalid'),{once:true});
    element.focus();
  }
}
function validateApplicationStep(){
  const section = applicationSections()[applicationStep];
  if(!section) return true;
  const t = curType();
  for(const el of section.querySelectorAll('input[required],textarea[required],select[required]')){
    const value = (el.value||'').trim();
    if(!value){
      const question = t.questions.find(q=>'f_'+q.id===el.id);
      showApplicationError(question ? 'Please complete “'+question.label+'” before continuing.' : 'Enter the email address where we can send your decision.',el); return false;
    }
    const question = t.questions.find(q=>'f_'+q.id===el.id);
    if(question && ['why','scenario','bugscenario'].includes(question.id) && value.length<20){
      showApplicationError('Please add a little more detail to “'+question.label+'” (at least 20 characters).',el); return false;
    }
    if(el.id==='f_email' && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value)){
      showApplicationError('Enter a valid email address so we can send your decision.',el); return false;
    }
  }
  return true;
}
function updateApplicationProgress(){
  const f = $('modForm'), bar = document.querySelector('.progress-track[role="progressbar"]');
  const text = $('applicationProgressText'), fill = $('applicationProgressFill');
  if(!f || !bar || !text || !fill) return;
  const required = Array.from(f.querySelectorAll('input[required],textarea[required],select[required]'));
  const complete = required.filter(el => el.value.trim() && (el.type !== 'email' || /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(el.value.trim()))).length;
  const pct = required.length ? Math.round(complete / required.length * 100) : 100;
  const sections = applicationSections();
  text.textContent = pct + '% complete · step ' + (Math.min(applicationStep+1,Math.max(sections.length,1))) + ' of ' + Math.max(sections.length,1);
  bar.setAttribute('aria-valuenow', String(pct));
  fill.style.width = pct + '%';
}
function renderForm(){
  const t = curType();
  const f = $('modForm'); f.innerHTML=''; f.style.display='block';
  const nav = $('applicationStepNav'); nav.innerHTML=''; applicationStep = 0;
  $('success').style.display='none';
  const emailSection = document.createElement('section');
  emailSection.className = 'form-section form-section-email';
  emailSection.id = 'application-step-0';
  emailSection.innerHTML = '<div class="form-section-heading"><span class="form-section-number">I</span><div><h3>Stay in touch</h3><p>We will send your receipt and decision here.</p></div></div>';
  const emLab = document.createElement('label');
  emLab.className = 'emailcore'; emLab.setAttribute('for','f_email');
  emLab.innerHTML = 'Email <span class="req">*</span>';
  const em = document.createElement('input');
  em.type='email'; em.id='f_email'; em.placeholder='you@example.com'; em.required=true; em.autocomplete='email';
  if(account && account.email){ em.value = account.email; em.readOnly = true; }
  const emailField = document.createElement('div'); emailField.className='form-field form-field-wide';
  emailField.append(emLab,em); emailSection.appendChild(emailField);
  if(account && account.email){
    const note = document.createElement('p'); note.className='emailnote';
    note.innerHTML = 'Signed in as <b>'+esc(account.email)+'</b>. <a href="/signin">Manage account</a>.';
    emailSection.appendChild(note);
  }
  const opt = document.createElement('label'); opt.className='checkline';
  const checked = !(account && account.emailUpdates === false);
  opt.innerHTML = '<input type="checkbox" id="f_email_updates"'+(checked?' checked':'')+'> Email me when my application is reviewed';
  emailSection.appendChild(opt); f.appendChild(emailSection);
  const chapters = [emailSection];
  const numerals = ['II','III','IV','V','VI','VII','VIII'];
  let activeChapter = 'Stay in touch';
  t.questions.forEach((q,index)=>{
    const chapter = questionChapter(q,index);
    let section = chapters[chapters.length-1];
    if(chapter !== activeChapter){
      section = document.createElement('section'); section.className='form-section';
      section.id = 'application-step-'+chapters.length;
      const numeral = numerals[chapters.length-1] || 'IX';
      section.innerHTML = '<div class="form-section-heading"><span class="form-section-number">'+numeral+'</span><div><h3>'+esc(chapter)+'</h3><p>Share enough detail for us to understand your answer.</p></div></div>';
      chapters.push(section); f.appendChild(section); activeChapter=chapter;
    }
    const lab = document.createElement('label'); lab.htmlFor='f_'+q.id;
    lab.innerHTML = esc(q.label) + (q.required ? ' <span class="req">*</span>' : '');
    let el;
    if(q.type==='textarea'){ el = document.createElement('textarea'); }
    else if(q.type==='select'){
      el = document.createElement('select');
      const prompt = document.createElement('option'); prompt.value=''; prompt.textContent='Choose an option'; prompt.disabled=true; prompt.selected=true; el.appendChild(prompt);
      (q.options||'').split(',').map(s=>s.trim()).filter(Boolean).forEach(o=>{
        const op=document.createElement('option'); op.value=o; op.textContent=o; el.appendChild(op);
      });
    } else { el=document.createElement('input'); el.type=q.type||'text'; }
    el.id='f_'+q.id; el.placeholder=q.placeholder||''; el.required=!!q.required;
    const field = document.createElement('div'); field.className='form-field'+(q.type==='textarea'?' form-field-wide':'');
    field.append(lab,el); section.appendChild(field);
  });
  const actions = document.createElement('div'); actions.className='form-submit-wrap';
  const error = document.createElement('div'); error.id='applicationError'; error.className='form-error'; error.setAttribute('role','alert'); error.hidden=true; f.appendChild(error);
  actions.innerHTML = '<div class="form-step-actions"><button class="step-previous" type="button">← Previous</button><span id="applicationStepCounter"></span><div class="step-action-end"><button class="step-next" type="button">Next Step <span aria-hidden="true">→</span></button><button class="btn-primary step-submit" type="submit">Submit '+esc(t.name)+' Application</button></div></div>';
  f.appendChild(actions);
  const next = actions.querySelector('.step-next'), previous = actions.querySelector('.step-previous');
  next.addEventListener('click',()=>{ if(validateApplicationStep()) setApplicationStep(applicationStep+1,true); });
  previous.addEventListener('click',()=>setApplicationStep(applicationStep-1,true));
  chapters.forEach((section,index)=>{
    const button = document.createElement('button'); button.type='button'; button.className='step-link';
    button.setAttribute('aria-controls',section.id);
    button.innerHTML = '<span class="step-link-number">'+String(index+1).padStart(2,'0')+'</span><span class="step-link-name">'+esc(section.querySelector('h3').textContent)+'</span><span class="step-link-mark" aria-hidden="true"></span>';
    button.addEventListener('click',()=>setApplicationStep(index,true)); nav.appendChild(button);
  });
  f.oninput = updateApplicationProgress;
  f.onchange = updateApplicationProgress;
  setApplicationStep(0,false);
}
async function submitApp(e){
  e.preventDefault();
  const t = curType();
  const answers = {};
  for(const q of t.questions){
    const el = $('f_'+q.id);
    const v = (el.value||'').trim();
    if(q.required && !v){ const step=applicationSections().findIndex(s=>s.contains(el)); if(step>=0) setApplicationStep(step,false); showApplicationError('Please complete “'+q.label+'” before submitting.',el); return false; }
    if((q.id==='why'||q.id==='scenario'||q.id==='bugscenario') && v.length<20){ const step=applicationSections().findIndex(s=>s.contains(el)); if(step>=0) setApplicationStep(step,false); showApplicationError('Please add a little more detail to “'+q.label+'” (at least 20 characters).',el); return false; }
    if(q.id==='discordId' && v && !/^\d{17,20}$/.test(v.replace(/\D/g,''))){ const step=applicationSections().findIndex(s=>s.contains(el)); if(step>=0) setApplicationStep(step,false); showApplicationError('Enter the 17-20 digit Discord User ID (not your username). Right-click your name in Discord → Copy User ID.',el); return false; }
    answers[q.id]=v;
  }
  const emailEl = $('f_email');
  const email = (emailEl && emailEl.value || '').trim();
  if(!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)){ const step=applicationSections().findIndex(s=>s.contains(emailEl)); if(step>=0) setApplicationStep(step,false); showApplicationError('Enter a valid email address so we can send your decision.',emailEl); return false; }
  const emailUpdates = !!($('f_email_updates') && $('f_email_updates').checked);
  const done = busyOn(e.target.querySelector('button[type=submit]'), 'Sending');
  try{
    const r = await fetch('/api/applications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:t.id,answers,email,emailUpdates})});
    const j = await r.json();
    if(r.status===401){ location.href='/signin?next='+encodeURIComponent('/#apply-form'); return false; }
    if(!r.ok) throw new Error(j.error||'Submit failed');
    $('modForm').style.display='none';
    $('success').style.display='block';
    document.body.classList.add('application-received');
    $('success').setAttribute('tabindex','-1'); $('success').focus();
    $('successMsg').textContent = j.successMessage || t.successMessage || '';
    $('newAppId').textContent = j.appId;
    const se = $('successEmail');
    if(se){
      if(j.email && j.emailUpdates === false){
        se.style.display='block';
        se.innerHTML = 'Email updates are off. <a href="/signin">Manage account</a> to check the result at any time.';
      } else if(j.email){
        se.style.display='block';
        se.innerHTML = j.mailConfigured
          ? 'A receipt is on its way to <b>'+esc(j.email)+'</b>. Your decision will be emailed there too. <a href="/signin">Manage account</a>'
          : 'We saved <b>'+esc(j.email)+'</b> for your decision. <a href="/signin">Manage account</a> to track it.';
      } else se.style.display='none';
    }
    renderApprovedPublic();
  }catch(err){ alert(err.message); }
  finally{ done(); }
  return false;
}
function resetForm(noScroll=false){
  document.body.classList.remove('application-focus','application-received');
  if($('roleDetail')) $('roleDetail').hidden=true;
  $('applyCard').style.display='none';
  $('roleMenu').style.display='block'; renderTypeCards();
  const previousRole = Array.from(document.querySelectorAll('#roleCards button')).find(button=>button.dataset.roleId===currentTypeId && !button.disabled);
  if(previousRole && !noScroll) previousRole.focus({preventScroll:true});
  if(!noScroll) document.getElementById('roleMenu').scrollIntoView({ behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth' });
}
function copyAppId(){ const t=$('newAppId').textContent; navigator.clipboard?.writeText(t); alert('Copied: '+t); }

async function checkStatus(){
  const id = $('statusInput').value.trim().toUpperCase();
  const box = $('statusResult'); box.innerHTML='';
  if(!id){ box.innerHTML='<p class="hint">Enter your ID.</p>'; return; }
  const done = busyOn(document.querySelector('#status .btn-confirm'), 'Checking');
  try{
    const r = await fetch('/api/status/'+encodeURIComponent(id));
    if(!r.ok) throw 0;
    const s = await r.json();
    const cls = s.status||'pending';
    const word = cls==='approved'?'Accepted':cls==='denied'?'Not accepted':'Under review';
    box.innerHTML = `<div class="status-box ${cls}"><b>${esc(s.appId)}</b> · ${esc(s.typeName||'')}<br><span class="status ${cls}">${word}</span><br><span class="hint">Applicant: ${esc(s.who||'')}</span><br><span class="hint">Submitted: ${esc(s.date||'')}</span>${s.adminNote?'<br><br><b>Note from staff:</b><br>'+esc(s.adminNote):''}</div>`;
  }catch{
    box.innerHTML = '<div class="status-box pending">No application found for <b>'+esc(id)+'</b></div>';
  }
  finally{ done(); }
}
async function renderApprovedPublic(){
  const wrap=$('accepted'), list=$('approvedList');
  const sel=$('acceptedFilter');
  const keep = sel.value;
  sel.innerHTML='<option value="">All roles</option>';
  config.applicationTypes.forEach(t=>{ if(t.showApproved){ const o=document.createElement('option'); o.value=t.id; o.textContent=t.name; sel.appendChild(o); } });
  sel.value = keep;
  $('acceptedTitle').textContent = config.approvedTitle || 'New team members';
  try{
    const r = await fetch('/api/approved');
    let arr = await r.json();
    if(sel.value) arr = arr.filter(s=>s.type===sel.value);
    if(!config.showApproved || !arr.length){ wrap.style.display='none'; return; }
    wrap.style.display='block'; list.innerHTML='';
    arr.forEach(s=>{
      const d=document.createElement('div'); d.className='arow';
      d.innerHTML = `<b>${esc(s.username)}</b><span class="meta">${esc(typeName(s.type))} · ${esc((s.date||'').slice(0,10))}</span>`;
      list.appendChild(d);
    });
  }catch{ wrap.style.display='none'; }
}

// ---- editor auth ----
async function initStaffSession(){
  try{
    const r = await fetch('/api/staff/session',{cache:'no-store'});
    if(!r.ok) return;
    const j = await r.json().catch(()=>({}));
    if(!j || !j.staff) return;
    staffSession = j;
    if(j.username) sessionStorage.setItem('staff_name', j.username);
    unlocked = true;
    editCode = '';
  }catch{}
}
function isViewer(){ return !!(staffSession && staffSession.role === 'viewer'); }
function isReviewer(){ return !!(staffSession && staffSession.role === 'reviewer'); }
function isLimitedStaff(){ return isViewer() || isReviewer(); }
function applyStaffTabVisibility(){
  const staffBtn = $('tabBtnStaffAccounts');
  if(staffBtn){
    const isOwner = !!(staffSession && staffSession.role === 'owner');
    // The legacy edit code also unlocks owner-only tools.
    const legacyOwner = !staffSession && !!editCode;
    staffBtn.style.display = (isOwner || legacyOwner) ? '' : 'none';
  }
  const reviewBtn = $('tabBtnStaffReview');
  if(reviewBtn){
    // Staff accounts (including viewers) and legacy edit-code owners get the review tab.
    reviewBtn.style.display = (!!staffSession || !!editCode) ? '' : 'none';
  }
}
function applyStaffRoleUI(){
  const viewer = isViewer();
  const reviewer = isReviewer();
  const limited = isLimitedStaff();
  if(limited){
    const allowed = viewer ? ['apps','staffreview'] : ['staffreview'];
    document.querySelectorAll('#editor .tabs button[data-tab]').forEach(b=>{
      const tab = b.getAttribute('data-tab');
      b.style.display = allowed.includes(tab) ? '' : 'none';
    });
  }
  const saveButtons = '#editor button[onclick="saveConfig()"], #editor button[onclick="resetConfig()"]';
  document.querySelectorAll(saveButtons).forEach(b=>{ b.style.display = limited ? 'none' : ''; });
  ['exportCSV(','backupAll(','clearSubs('].forEach(fn=>{
    document.querySelectorAll('#editor button[onclick*="'+fn+'"]').forEach(b=>{ b.style.display = limited ? 'none' : ''; });
  });
  const restoreBtn = document.querySelector('#editor button[onclick*="restoreFile"]');
  if(restoreBtn) restoreBtn.style.display = limited ? 'none' : '';
  const dirty = $('dirtyDot');
  if(dirty) dirty.style.display = limited ? 'none' : '';
  if(limited){
    const active = document.querySelector('#editor .tabs button.active');
    if(active && active.style.display === 'none'){
      const btn = (reviewer ? null : document.querySelector('#editor .tabs button[data-tab="apps"]')) ||
                  document.querySelector('#editor .tabs button[data-tab="staffreview"]');
      if(btn) switchTab(btn.getAttribute('data-tab'), btn);
    }
  }
}
function openCodeModal(){
  if(unlocked){ showEditor(); return; }
  $('codeModal').style.display='flex'; $('codeError').textContent=''; $('codeInput').value='';
  setTimeout(()=>$('codeInput').focus(),50);
}
function closeCodeModal(){ $('codeModal').style.display='none'; }
async function checkCode(){
  const v = $('codeInput').value.trim();
  if(!v){ $('codeError').textContent='Enter the code.'; return; }
  try{
    const r = await fetch('/api/admin/applications',{headers:{'x-edit-code':v}});
    if(!r.ok) throw 0;
    editCode = v; sessionStorage.setItem('mod_edit_code', v);
    unlocked = true; closeCodeModal(); showEditor();
  }catch{ $('codeError').textContent='Wrong code.'; }
}
// ---- owner: staff sign-in accounts ----
async function renderStaffAccounts(){
  const list = $('staffAccountList');
  if(!list) return;
  list.innerHTML = '<p class="hint">Loading staff accounts…</p>';
  try{
    const r = await fetch('/api/admin/staff',{headers:headers()});
    if(r.status === 403){ list.innerHTML = '<p class="hint">Only the owner can manage staff accounts.</p>'; return; }
    const j = await r.json().catch(()=>({}));
    if(!r.ok){ list.innerHTML = '<p class="hint">'+esc(j.error||'Could not load staff accounts. Try again.')+'</p>'; return; }
    const accounts = j.accounts || [];
    if(!accounts.length){ list.innerHTML = '<p class="hint">No staff accounts yet.</p>'; return; }
    list.innerHTML = accounts.map(a=>{
      const last = a.lastLoginAt ? new Date(a.lastLoginAt).toLocaleString() : 'never';
      const roleLabel = a.role === 'owner' ? 'Owner' : a.role === 'viewer' ? 'Viewer (read-only)' : a.role === 'reviewer' ? 'Reviewer (applications only)' : 'Staff';
      const opt = (value, label) => `<option value="${value}"${a.role === value ? ' selected' : ''}>${label}</option>`;
      return `<div class="staff-account-item">`
        + `<div><b>${esc(a.username)}</b> <span class="hint">${roleLabel}${a.active === false ? ' · disabled' : ''}</span>`
        + `<br><span class="hint">Added ${esc(String(a.createdAt || '').slice(0,10))} · last sign-in ${esc(last)}</span></div>`
        + `<div class="row" style="margin:0"><select aria-label="Access level for ${esc(a.username)}" onchange="setStaffRole('${esc(a.id)}', this.value)">`
        + opt('staff','Staff — edit + decide') + opt('viewer','Viewer — read-only') + opt('owner','Owner') + opt('reviewer','Reviewer — apps only')
        + `</select><button type="button" class="btn-small" onclick="resetStaffPassword('${esc(a.id)}')">Set password</button>`
        + `<button type="button" class="btn-small" onclick="removeStaffAccount('${esc(a.id)}')">Remove</button></div>`
        + `</div>`;
    }).join('');
  }catch{ list.innerHTML = '<p class="hint">Could not load staff accounts. Try again.</p>'; }
}
async function addStaffAccount(e){
  e.preventDefault();
  const msg = $('staffAccountMsg');
  const username = ($('staffNewUser').value || '').trim().toLowerCase();
  const password = $('staffNewPass').value || '';
  const role = ['owner','viewer','reviewer'].includes($('staffNewRole').value) ? $('staffNewRole').value : 'staff';
  if(!username || password.length < 8){
    msg.textContent = 'Enter a username and a password of at least 8 characters.';
    return;
  }
  msg.textContent = 'Adding…';
  try{
    const r = await fetch('/api/admin/staff',{method:'POST',headers:headers(),body:JSON.stringify({username,password,role})});
    const j = await r.json().catch(()=>({}));
    if(!r.ok){ msg.textContent = j.error || 'Could not add that account.'; return; }
    $('staffNewUser').value = ''; $('staffNewPass').value = ''; $('staffNewRole').value = 'staff';
    msg.textContent = 'Added ' + (j.account ? j.account.username : username) + '. They can sign in at /signin → Staff.';
    renderStaffAccounts();
  }catch{ msg.textContent = 'Could not reach the server. Try again.'; }
}
async function setStaffRole(id, role){
  const msg = $('staffAccountMsg');
  try{
    const r = await fetch('/api/admin/staff/' + encodeURIComponent(id) + '/role',{method:'POST',headers:headers(),body:JSON.stringify({role})});
    const j = await r.json().catch(()=>({}));
    if(!r.ok){ msg.textContent = j.error || 'Could not change that access level.'; renderStaffAccounts(); return; }
    msg.textContent = 'Access updated.';
    renderStaffAccounts();
  }catch{ msg.textContent = 'Could not reach the server. Try again.'; }
}
async function resetStaffPassword(id){
  const password = prompt('New password for this staff account (at least 8 characters):');
  if(password === null) return;
  const msg = $('staffAccountMsg');
  if(password.length < 8){ msg.textContent = 'Password must be at least 8 characters.'; return; }
  try{
    const r = await fetch('/api/admin/staff/' + encodeURIComponent(id) + '/password',{method:'POST',headers:headers(),body:JSON.stringify({password})});
    const j = await r.json().catch(()=>({}));
    if(!r.ok){ msg.textContent = j.error || 'Could not change that password.'; return; }
    msg.textContent = 'Password updated.';
    renderStaffAccounts();
  }catch{ msg.textContent = 'Could not reach the server. Try again.'; }
}
async function removeStaffAccount(id){
  if(!confirm('Remove this staff account? They will be signed out everywhere.')) return;
  const msg = $('staffAccountMsg');
  try{
    const r = await fetch('/api/admin/staff/' + encodeURIComponent(id),{method:'DELETE',headers:headers()});
    const j = await r.json().catch(()=>({}));
    if(!r.ok){ msg.textContent = j.error || 'Could not remove that account.'; return; }
    msg.textContent = 'Staff account removed.';
    renderStaffAccounts();
  }catch{ msg.textContent = 'Could not reach the server. Try again.'; }
}
function switchTab(name,btn){
  if(name === 'staffaccounts') renderStaffAccounts();
  if(name === 'staffreview'){ renderSubs('staff'); markLongAnswers(appEl('subs','staff')); }
  if(name === 'apps'){ renderSubs(); markLongAnswers($('subs')); }
  if(name === 'tickets') renderTickets();
  if(name === 'reports') renderReports();
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.tabpane').forEach(p=>p.classList.remove('active'));
  $('tab-'+name).classList.add('active');
}
async function loadMailStatus(){
  const box=$('mailStatus'); if(!box) return;
  try{
    const r=await fetch('/api/admin/sync',{headers:{'x-edit-code':editCode}});
    if(!r.ok) throw 0;
    const j=await r.json(); const m=j.mail||{};
    box.innerHTML = (m.configured
        ? '<b style="color:#9fc59f">Delivery ON</b> · '+esc(m.provider||'email')+' · from '+esc(m.from||'')
        : '<b style="color:#d08a92">Delivery OFF</b> — emails are queued only')
      + '<br>Queued: '+(m.queued||0)+' · Sent: '+(m.sent||0)+' · Failed: '+(m.failed||0);
  }catch{ box.textContent='Could not load email status.'; }
}
async function sendTestMail(){
  const to=($('mailTestTo').value||'').trim();
  if(!to){ alert('Enter an email to send the test to.'); return; }
  const r=await fetch('/api/admin/mail/test',{method:'POST',headers:headers(),body:JSON.stringify({to})});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){ alert(j.error||'Test failed'); return; }
  alert('Test sent from '+j.from);
  loadMailStatus();
}
async function notifyApp(appId, scope=''){
  const r=await fetch('/api/admin/applications/'+appId+'/notify',{method:'POST',headers:headers()});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){ alert(j.error||'Could not send'); return; }
  alert(j.queued?'Decision email queued.':'Nothing queued — check the email settings.');
  loadMailStatus();
}
function toggleCode(){ const i=$('e_code'); i.type=i.type==='password'?'text':'password'; }
function fileToDataUrl(file,cb){ const r=new FileReader(); r.onload=()=>cb(r.result); r.readAsDataURL(file); }
function clearImg(k){ config[k]=''; syncImgPreviews(); }
function syncImgPreviews(){
  const map={bannerImage:'p_banner',logoImage:'p_logo',backgroundImage:'p_bg'};
  for(const k in map){ const img=$(map[k]); if(!img) continue; if(config[k]){ img.src=config[k]; img.style.display='block'; } else img.style.display='none'; }
}
function syncGlowEditor(){
  const g = glowConfig();
  if(!$('e_glowOn')) return;
  $('e_glowOn').checked = g.enabled !== false;
  const color = safeHex(g.color, DEFAULT_GLOW.color);
  $('e_glowColor').value = color; $('e_glowColorText').value = color;
  $('e_newText').value = g.newText || DEFAULT_GLOW.newText;
  const newColor = safeHex(g.newColor, DEFAULT_GLOW.newColor);
  $('e_newColor').value = newColor; $('e_newColorText').value = newColor;
}
function renderAnnouncePreview(){
  const box = $('announcePreview'); if(!box) return;
  const msg = $('e_announce')?.value.trim();
  const tone = ['open','info','important','celebrate'].includes($('e_announceTone')?.value) ? $('e_announceTone').value : 'open';
  box.dataset.tone = tone;
  box.style.display = msg ? 'flex' : 'none';
  const m = $('announcePreviewMessage'); if(m) m.textContent = msg || 'Your message will appear here.';
  const link = $('announcePreviewLink');
  if(link){
    const href = $('e_announceLink')?.value.trim();
    const label = $('e_announceLinkText')?.value.trim();
    if(href && label){ link.href = href; link.textContent = label + ' ↗'; link.hidden = false; }
    else link.hidden = true;
  }
}
const EDITOR_THEMES = [
  {id:'noir', name:'Noir', swatch:'#c14a54'},
  {id:'ivory', name:'Ivory', swatch:'#efeae1'},
  {id:'midnight', name:'Midnight', swatch:'#9fd0f2'},
  {id:'ember', name:'Ember', swatch:'#e2a35a'},
  {id:'mono', name:'Mono', swatch:'#dcdcdc'},
];
let editorThemeReady = false;
function applyEditorTheme(id, persist=true){
  const t = EDITOR_THEMES.find(x=>x.id===id) || EDITOR_THEMES[0];
  document.body.dataset.editorTheme = t.id;
  const label = $('edThemeName'); if(label) label.textContent = t.name;
  const menu = $('edThemeMenu');
  if(menu) menu.querySelectorAll('button[data-theme]').forEach(b=>b.setAttribute('aria-checked', String(b.dataset.theme===t.id)));
  if(persist){ try{ localStorage.setItem('ww_editor_theme', t.id); }catch{} }
}
function closeThemeMenu(){
  const menu = $('edThemeMenu'), btn = $('edThemeBtn');
  if(menu) menu.hidden = true;
  if(btn) btn.setAttribute('aria-expanded','false');
}
function toggleThemeMenu(force){
  const menu = $('edThemeMenu'), btn = $('edThemeBtn');
  if(!menu || !btn) return;
  const open = typeof force === 'boolean' ? force : menu.hidden;
  menu.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
}
function initEditorTheme(){
  if(editorThemeReady) return;
  editorThemeReady = true;
  const menu = $('edThemeMenu'), btn = $('edThemeBtn');
  if(!menu || !btn) return;
  menu.innerHTML = EDITOR_THEMES.map(t=>
    `<button type="button" role="menuitemradio" data-theme="${t.id}" aria-checked="false"><span class="swatch" style="background:${t.swatch}"></span>${t.name}</button>`).join('');
  menu.addEventListener('click', e=>{
    const b = e.target.closest('button[data-theme]');
    if(!b) return;
    applyEditorTheme(b.dataset.theme);
    closeThemeMenu();
  });
  btn.addEventListener('click', e=>{ e.stopPropagation(); toggleThemeMenu(); });
  document.addEventListener('click', e=>{ if(!e.target.closest('.ed-theme')) closeThemeMenu(); });
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeThemeMenu(); });
  let saved = '';
  try{ saved = localStorage.getItem('ww_editor_theme') || ''; }catch{}
  applyEditorTheme(EDITOR_THEMES.some(t=>t.id===saved) ? saved : 'noir', false);
}
function showEditor(refetch=true){
  initEditorTheme();
  applyStaffTabVisibility();
  applyStaffRoleUI();
  if(window.StaffProfiles) window.StaffProfiles.editor();
  registerCopyDesignTargets();
  $('editor').style.display='block';
  $('e_title').value=config.title;
  $('e_subtitle').value=config.subtitle||'';
  $('e_announce').value=config.announcement||'';
  $('e_announceEnabled').checked=config.announcementEnabled!==false;
  $('e_announceTone').value=['open','info','important','celebrate'].includes(config.announcementTone)?config.announcementTone:'open';
  $('e_announceLink').value=config.announcementLink||'';
  $('e_announceLinkText').value=config.announcementLinkText||'';
  renderAnnouncePreview();
  $('e_cdShow').checked=!!(config.countdown && config.countdown.show);
  $('e_cdTitle').value=(config.countdown && config.countdown.title)||'';
  $('e_cdTarget').value=isoToLocal(config.countdown && config.countdown.target);
  $('e_cdVideo').value=(config.countdown && config.countdown.endVideo)||'';
  $('e_cdAmbience').value=(config.countdown && config.countdown.ambience)||'';
  $('e_cdDaysLine').value=(config.countdown && config.countdown.daysLine)||'day {d} left.';
  $('e_cdFinalLine').value=(config.countdown && config.countdown.finalLine)||'{h}h {m}m {s}s left.';
  $('e_cdSubLine').value=(config.countdown && config.countdown.subLine)||'{h}h {m}m {s}s to go';
  $('e_cdCompletedLine').value=(config.countdown && config.countdown.completedLine)||'The update is live!';
  $('e_cdEndCardLine').value=(config.countdown && config.countdown.endCardLine)||'That was it.';
  $('e_cdSoonLine').value=(config.countdown && config.countdown.soonLine)||'soon.';
  $('e_code').value = staffSession ? '' : editCode;
  $('e_code').placeholder = staffSession ? 'Leave blank to keep the current code' : 'Set a private edit code';
  $('e_showApproved').checked=config.showApproved!==false;
  $('e_approvedTitle').value=config.approvedTitle||'';
  $('e_accent').value=config.accent||'#A62C35';
  $('e_bg').value=config.bg||'#080809';
  $('e_bannerUrl').value=config.bannerImage?.startsWith('data:')?'':(config.bannerImage||'');
  $('e_showBanner').checked=config.showBanner===true;
  $('e_logoUrl').value=config.logoImage?.startsWith('data:')?'':(config.logoImage||'');
  $('e_bgUrl').value=config.backgroundImage?.startsWith('data:')?'':(config.backgroundImage||'');
  $('e_rules').value=config.rules||'';
  $('e_top').value=config.topText||'';
  $('e_bottom').value=config.bottomText||'';
  const about = Object.assign({}, DEFAULT_ABOUT, config.about || {});
  Object.keys(DEFAULT_ABOUT).forEach(k=>{ const el=$('e_about'+k[0].toUpperCase()+k.slice(1)); if(el) el.value=about[k]; });
  $('e_staffName').value=staffName();
  syncImgPreviews(); renderTypeEditor(); syncQType(); renderQEditor(); renderFaqEditor(); renderDecor(); renderDecorList(); syncGlowEditor();
  renderPublicCopyEditor();
  syncAppTypeFilter(); syncAppTypeFilter('staff');
  loadMailStatus();
  markClean();
  if(window.__refT) clearInterval(window.__refT);
  const refreshActiveStaffPane = ()=>{
    const active = document.querySelector('#editor .tabs button.active')?.getAttribute('data-tab');
    if(active === 'staffreview') renderSubs('staff');
    else if(active === 'apps') renderSubs();
    else if(active === 'tickets') renderTickets();
    else if(active === 'reports') renderReports();
  };
  window.__refT = setInterval(()=>{
    if(!unlocked) return;
    const a = document.activeElement;
    if(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    refreshActiveStaffPane();
  }, 30000);
  if(refetch){ renderSubs(); renderTickets(); renderReports(); }
}
async function lockEditor(){
  if(unlocked && editorDirty){
    try{
      collectEditor();
      const r = await fetch('/api/admin/config',{method:'POST',headers:headers(),body:JSON.stringify(config, (key, value) => key === 'staffProfiles' ? undefined : value)});
      if(!r.ok) throw 0;
      if(config.editCode){ editCode = config.editCode; sessionStorage.setItem('mod_edit_code', config.editCode); }
      markClean();
    }catch{ alert('Auto-save failed — check connection, then lock again.'); return; }
  }
  if(staffSession){
    try{ await fetch('/api/staff/signout',{method:'POST',headers:{'Content-Type':'application/json'}}); }catch{}
    staffSession = null;
    sessionStorage.removeItem('staff_name');
  }
  unlocked=false; editCode=''; sessionStorage.removeItem('mod_edit_code'); selectedDecor=null; designOn=false;
  if(window.__refT){ clearInterval(window.__refT); window.__refT = null; }
  document.body.classList.remove('design-on');
  $('editor').style.display='none'; renderDecor();
}
function edType(i){ return config.applicationTypes[i]; }
function renderTypeEditor(){
  const w=$('typeEditor'); w.innerHTML='';
  config.applicationTypes.forEach((t,i)=>{
    const d=document.createElement('div'); d.className='type-item';
    d.innerHTML=`<b>${esc(t.name)}</b> <span class="hint">id: ${esc(t.id)} · prefix: ${esc(t.prefix)}</span>
      <label>Role name</label><input value="${esc(t.name)}" oninput="edType(${i}).name=this.value">
      <label>Dropdown blurb</label><input value="${esc(t.blurb||'')}" oninput="edType(${i}).blurb=this.value">
      <div class="row"><span style="flex:1"><label>ID prefix (on application IDs)</label><input value="${esc(t.prefix||'')}" oninput="edType(${i}).prefix=this.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6)"></span></div>
      <label>Intro (above the form)</label><textarea rows="2" oninput="edType(${i}).intro=this.value">${esc(t.intro||'')}</textarea>
      <label>Success message</label><textarea rows="2" oninput="edType(${i}).successMessage=this.value">${esc(t.successMessage||'')}</textarea>
      <label style="font-size:13px"><input type="checkbox" ${t.showApproved!==false?'checked':''} style="width:auto" onchange="edType(${i}).showApproved=this.checked"> Show in public Accepted list</label>
      <label style="font-size:13px"><input type="checkbox" ${t.open!==false?'checked':''} style="width:auto" onchange="edType(${i}).open=this.checked"> Accepting applications (untick to close this role)</label>`;
    w.appendChild(d);
  });
}
function syncQType(){
  const s=$('e_qtype'); const keep=s.value;
  s.innerHTML='';
  config.applicationTypes.forEach(t=>{ const o=document.createElement('option'); o.value=t.id; o.textContent=t.name; s.appendChild(o); });
  s.value = config.applicationTypes.some(t=>t.id===keep) ? keep : config.applicationTypes[0].id;
}
function qType(){ return config.applicationTypes.find(t=>t.id===$('e_qtype').value) || config.applicationTypes[0]; }
function renderQEditor(){
  const t=qType();
  const w=$('qEditor'); w.innerHTML='';
  t.questions.forEach((q,i)=>{
    const d=document.createElement('div'); d.className='q-item';
    const ti=config.applicationTypes.indexOf(t);
    d.innerHTML=`<strong>Q${i+1}</strong>
      <div class="row"><button class="btn-small" onclick="moveQ(${i},-1)">↑</button><button class="btn-small" onclick="moveQ(${i},1)">↓</button><button class="btn-small" onclick="delQ(${i})">Delete</button></div>
      <label>Question text</label><input value="${esc(q.label)}" oninput="config.applicationTypes[${ti}].questions[${i}].label=this.value">
      <div class="row"><select onchange="config.applicationTypes[${ti}].questions[${i}].type=this.value">${['text','number','textarea','select'].map(x=>`<option ${q.type===x?'selected':''} value="${x}">${x}</option>`).join('')}</select>
      <input placeholder="Placeholder help text" value="${esc(q.placeholder||'')}" oninput="config.applicationTypes[${ti}].questions[${i}].placeholder=this.value"></div>
      <label>Options (for dropdown only, comma separated)</label><input value="${esc(q.options||'')}" oninput="config.applicationTypes[${ti}].questions[${i}].options=this.value">
      <label style="font-size:13px"><input type="checkbox" ${q.required?'checked':''} style="width:auto" onchange="config.applicationTypes[${ti}].questions[${i}].required=this.checked"> Required</label>`;
    w.appendChild(d);
  });
}
function addQuestion(){ qType().questions.push({id:'q'+Date.now(),label:'New Question',type:'text',placeholder:'',required:true,options:''}); markDirty(); renderQEditor(); }
function delQ(i){ if(!confirm('Delete this question?')) return; qType().questions.splice(i,1); markDirty(); renderQEditor(); }
function moveQ(i,dir){ const qs=qType().questions; const j=i+dir; if(j<0||j>=qs.length) return; const t2=qs[i]; qs[i]=qs[j]; qs[j]=t2; markDirty(); renderQEditor(); }
function insertInline(where){
  if(!inlineDataUrl){ alert('Upload a picture first.'); return; }
  const tag=`<br><img src="${inlineDataUrl}" style="max-width:100%;border-radius:12px;"><br>`;
  $(where==='top'?'e_top':'e_bottom').value+=tag;
  inlineDataUrl=''; $('p_inline').style.display='none';
  alert('Inserted! Hit Save All Changes to publish.');
}
let editorDirty = false;
function markDirty(){ editorDirty = true; const d = $('dirtyDot'); if(d) d.classList.add('on'); }
function markClean(){ editorDirty = false; const d = $('dirtyDot'); if(d) d.classList.remove('on'); }
function collectEditor(){
  config.title = $('e_title').value || config.title;
  config.subtitle = $('e_subtitle').value;
  config.announcement = $('e_announce').value;
  config.announcementEnabled = $('e_announceEnabled').checked;
  config.announcementTone = ['open','info','important','celebrate'].includes($('e_announceTone').value) ? $('e_announceTone').value : 'open';
  config.announcementLink = $('e_announceLink').value.trim();
  config.announcementLinkText = $('e_announceLinkText').value.trim();
  config.countdown = Object.assign({}, config.countdown, {
    show: $('e_cdShow').checked,
    title: $('e_cdTitle').value,
    target: localToIso($('e_cdTarget').value),
    endVideo: $('e_cdVideo').value.trim(),
    ambience: $('e_cdAmbience').value.trim(),
    daysLine: $('e_cdDaysLine').value,
    finalLine: $('e_cdFinalLine').value,
    subLine: $('e_cdSubLine').value,
    completedLine: $('e_cdCompletedLine').value,
    endCardLine: $('e_cdEndCardLine').value,
    soonLine: $('e_cdSoonLine').value,
  });
  config.showApproved = $('e_showApproved').checked;
  config.approvedTitle = $('e_approvedTitle').value;
  config.accent = $('e_accent').value;
  config.videoOrder = normalizeVideoOrder(videoOrderDraft);
  config.bg = $('e_bg').value;
  if($('e_glowOn')) config.roleGlow = {
    enabled: $('e_glowOn').checked,
    color: safeHex($('e_glowColor').value, DEFAULT_GLOW.color),
    newText: ($('e_newText').value || DEFAULT_GLOW.newText).slice(0,12),
    newColor: safeHex($('e_newColor').value, DEFAULT_GLOW.newColor),
  };
  const bu = $('e_bannerUrl').value.trim(); if(bu) config.bannerImage = bu;
  config.showBanner = $('e_showBanner').checked;
  const lu = $('e_logoUrl').value.trim(); if(lu) config.logoImage = lu;
  const gu = $('e_bgUrl').value.trim(); if(gu) config.backgroundImage = gu;
  config.rules = $('e_rules').value;
  config.topText = $('e_top').value;
  config.bottomText = $('e_bottom').value;
  config.about = Object.keys(DEFAULT_ABOUT).reduce((a,k)=>{ a[k]=$('e_about'+k[0].toUpperCase()+k.slice(1)).value; return a; },{});
  config.copy = config.copy || {};
  publicCopyTargets.forEach(t=>{ const field=$('copy_'+t.key); if(field) config.copy[t.key]=field.value; });
  const nc = $('e_code').value.trim();
  if(nc) config.editCode = nc;
}
async function saveConfig(){
  collectEditor();
  if(!config.editCode && !staffSession){ alert('Edit code cannot be empty'); return; }
  const r = await fetch('/api/admin/config',{method:'POST',headers:headers(),body:JSON.stringify(config, (key, value) => key === 'staffProfiles' ? undefined : value)});
  if(r.status===401){ alert('Your staff session expired — sign in again.'); lockEditor(); return; }
  if(!r.ok){ alert('Save failed.'); return; }
  if(config.editCode){ editCode = config.editCode; sessionStorage.setItem('mod_edit_code', config.editCode); }
  markClean();
  await fetchConfig();
  const check = config.applicationTypes.map(t=>t.id+':'+(t.open!==false?'open':'closed')).join(', ');
  alert('Saved and verified live! (' + check + ')');
}
async function resetConfig(){
  if(!confirm('Reset to default?')) return;
  await fetch('/api/admin/reset',{method:'POST',headers:headers()});
  markClean();
  await fetchConfig();
}
function syncAppTypeFilter(scope=''){
  const s=appEl('appTypeFilter', scope); if(!s) return;
  const keep=s.value;
  s.innerHTML='<option value="">All roles</option>';
  config.applicationTypes.forEach(t=>{ const o=document.createElement('option'); o.value=t.id; o.textContent=t.name; s.appendChild(o); });
  s.value=keep;
}
async function renderAudit(scope=''){  try{
    const r = await fetch('/api/admin/audit',{headers:{'x-edit-code':editCode}});
    if(!r.ok) return;
    const log = await r.json();
    const w = appEl('auditLog', scope);
    if(!w) return;
    if(!log.length){ w.innerHTML=''; return; }
    w.innerHTML = '<div class="hint" style="margin-bottom:4px">Security log — latest staff actions:</div>' +
      log.slice(0,8).map(e=>`<div class="hint">· ${esc(e.t||'').slice(0,16).replace('T',' ')} — ${esc(e.act)}${e.id?' '+esc(e.id):''}${e.by?' · by '+esc(e.by):''}</div>`).join('');
  }catch{}
}
async function renderSubs(scope=''){
  const el = id => appEl(id, scope);
  const idOf = id => appName(id, scope);
  try{
  const searchEl = el('appSearch');
  const qr = (searchEl ? searchEl.value : '') || '';
  const q = qr.toLowerCase();
  const fEl = el('appFilter'), tfEl = el('appTypeFilter');
  const f = fEl ? fEl.value : '', tf = tfEl ? tfEl.value : '';
  const readOnly = isViewer();
  const r = await fetch('/api/admin/applications',{headers:{'x-edit-code':editCode}});
  if(!r.ok){
    const j = await r.json().catch(()=>({}));
    const w = el('subs'); if(w) w.innerHTML = '<p class="hint">'+esc(j.error||'Could not load applications. Try again.')+'</p>';
    return;
  }
  let subs = await r.json();
  if(!Array.isArray(subs)) subs = [];
  adminCache = subs;
  if(!isLimitedStaff()) renderAudit(scope);
  if(el('appDateFrom')?.value || el('appDateTo')?.value) window.__newestLimit = 0;
  let shown = subs.filter(s=>{
    if(f && s.status!==f) return false;
    if(tf && s.type!==tf) return false;
    if(q && !JSON.stringify(s).toLowerCase().includes(q)) return false;
    const from = el('appDateFrom')?.value, to = el('appDateTo')?.value;
    if(from || to){
      const d = mstDateStr(s.date);
      if(from && d < from) return false;
      if(to && d > to) return false;
    }
    return true;
  });
  const sortEl = el('appSort');
  const oldest = sortEl && sortEl.value === 'oldest';
  shown.sort((a,b)=>{
    const time = value => Number.isFinite(Date.parse(value)) ? Date.parse(value) : 0;
    const delta = time(a.date)-time(b.date);
    return oldest ? delta : -delta;
  });
  if(window.__newestLimit && window.__newestLimit > 0){ shown = shown.slice(0, window.__newestLimit); }
  const overview = el('staffOverview');
  if(overview) overview.textContent = `${subs.length} applications · ${subs.filter(s=>s.status==='pending').length} awaiting review · ${subs.filter(s=>s.status==='approved').length} accepted · ${subs.filter(s=>s.status==='denied').length} denied`;
  const countEl = el('subCount'); if(countEl) countEl.textContent = shown.length + ' of ' + subs.length;
  const w = el('subs'); if(!w) return;
  w.innerHTML = shown.length?'':'<p class="hint">No matches. Try a name, ID, or any answer word.</p>';
  const qmap = {};
  config.applicationTypes.forEach(t=>t.questions.forEach(x=>{ qmap[t.id+':'+x.id]=x.label; }));
  shown.forEach(s=>{
    const name = dispName(s);
    const d=document.createElement('div'); d.className='submission';
    let html=`<div class="sub-head"><div class="avatar">${esc(name.slice(0,1).toUpperCase()||'?')}</div>`
      +`<div class="who"><b>${hi(name,qr)}</b><span class="hint">${hi(s.appId||'',qr)} · ${hi(typeName(s.type),qr)} · ${hi(fmtMST(s.date),qr)}</span>`
      +`<span class="hint">${s.email?hi(s.email,qr):'<i>no email on file</i>'}${s.email&&s.emailUpdates===false?' · email updates off':''}${s.notifiedAt?' · decision email logged '+(s.notifiedAt||'').slice(0,10):''}</span></div>`
      +`<span class="status ${s.status}">${(s.status||'pending').toUpperCase()}</span></div>`;
    if(s.aiSummary){
      html+=`<div class="ai-summary"><div class="ai-summary-head"><b>AI summary</b><span class="hint">${esc((s.aiSummaryAt||'').slice(0,16).replace('T',' '))}</span></div><div class="ai-summary-body">${esc(s.aiSummary)}</div></div>`;
    }
    html+=`<div class="qa">`;
    Object.keys(s).forEach(k=>{
      if(['appId','type','date','status','adminNote','aiSummary','aiSummaryAt','email','emailUpdates','notifiedStatus','notifiedAt','receiptAt','accountId','discordId','roleAssignedAt','roleAssignedRoleId','roleAssignedRoleIds','roleError','acceptAnnouncedAt','acceptAnnounceError'].includes(k)) return;
      const lbl = qmap[s.type+':'+k] || k;
      html+=`<div class="qa-row"><span>${hi(lbl,qr)}</span><div class="ans-cell"><span class="ans" tabindex="0" role="button" aria-expanded="false" onclick="toggleAnswer(this)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleAnswer(this)}">${hi(s[k]||'-',qr)}</span><button type="button" class="ans-toggle" hidden onclick="toggleAnswer(this.previousElementSibling)">See more</button></div></div>`;
    });
    html+=`</div>`;
    const roleCount = Array.isArray(s.roleAssignedRoleIds) ? s.roleAssignedRoleIds.length : (s.roleAssignedAt ? 1 : 0);
    const roleLine = s.roleError
      ? `⚠️ ${roleCount ? `${roleCount} role${roleCount === 1 ? '' : 's'} assigned, the rest failed` : 'Role not assigned'} — ${esc(s.roleError)}`
      : s.roleAssignedAt
        ? `✅ ${roleCount} role${roleCount === 1 ? '' : 's'} assigned ${esc((s.roleAssignedAt||'').slice(0,16).replace('T',' '))}`
        : 'Role not assigned yet. Approving will try automatically.';
    html+=`<p class="hint">${roleLine}</p>`;
    if(s.status === 'approved' && s.type === 'moderator') {
      const pingLine = s.acceptAnnounceError
        ? `⚠️ Congratulations not posted — ${esc(s.acceptAnnounceError)}`
        : s.acceptAnnouncedAt
          ? `✅ Congratulated in Discord ${esc((s.acceptAnnouncedAt||'').slice(0,16).replace('T',' '))}`
          : 'Congratulations not posted yet. Press <b>Grant role</b> to retry.';
      html+=`<p class="hint">${pingLine}</p>`;
    }
    if(readOnly){
      if(s.email) html+=`<p class="hint"><b>Applicant email:</b> ${esc(s.email)}</p>`;
      if(s.adminNote) html+=`<p class="hint"><b>Staff note:</b> ${esc(s.adminNote)}</p>`;
      html+=`<p class="hint">Read-only access — you can view applications but not change them.</p>`;
      d.innerHTML=html;
      w.appendChild(d);
      markLongAnswers(d);
      return;
    }
    html+=`<label>Discord User ID (optional — only if the username lookup fails):</label><input value="${esc(s.discordId||'')}" id="${esc(idOf('discord_'+s.appId))}" inputmode="numeric" placeholder="17-20 digit Discord User ID">`;
    html+=`<label>Applicant email (used for the decision):</label><input type="email" value="${esc(s.email||'')}" id="${esc(idOf('email_'+s.appId))}" placeholder="name@example.com">`;
    html+=`<label>Staff note (seen by applicant):</label><input value="${esc(s.adminNote||'')}" id="${esc(idOf('note_'+s.appId))}" placeholder="e.g. Great app, welcome!">`;
    d.innerHTML=html;
    const bar=document.createElement('div'); bar.className='row';
    const bar2=document.createElement('div'); bar2.className='row';
    const mk=(t3,cls,fn)=>{ const b=document.createElement('button'); b.className=cls; b.textContent=t3; b.onclick=fn; return b; };
    bar.append(
      mk('Approve','btn-approve',()=>setStatus(s.appId,'approved',scope)),
      mk('Deny','btn-deny',()=>setStatus(s.appId,'denied',scope)),
      mk('Pending','btn-pending',()=>setStatus(s.appId,'pending',scope))
    );
    if(s.status === 'approved') bar.append(mk('Grant role','btn-small',()=>grantRole(s.appId,scope)));
    const sumBtn = mk(s.aiSummary?'Re-summarize':'Summarize (AI)','btn-small',()=>summarizeApp(s.appId,sumBtn,scope));
    bar2.append(
      sumBtn,
      mk('AI Accept','btn-small',()=>aiDecision(s.appId,'approved',scope)),
      mk('AI Deny','btn-small',()=>aiDecision(s.appId,'denied',scope)),
      mk('Save note','btn-small',async()=>{
        const noteEl=el('note_'+s.appId), emailEl=el('email_'+s.appId), discordEl=el('discord_'+s.appId);
        const r=await fetch('/api/admin/applications/'+s.appId+'/status',{method:'POST',headers:headers(),body:JSON.stringify({adminNote:noteEl?noteEl.value:undefined,email:emailEl?emailEl.value:undefined,discordId:discordEl?discordEl.value:undefined})});
        const j=await r.json().catch(()=>({}));
        if(!r.ok){ alert(j.error||'Could not save.'); return; }
        renderSubs(scope);
      }),
      mk('Delete','btn-small',()=>{ if(confirm('Delete ' + dispName(s) + ' (' + s.appId + ') forever?')) delSub(s.appId,scope); })
    );
    if(s.email && (s.status==='approved'||s.status==='denied')){
      bar2.insertBefore(mk('Re-email decision','btn-small',()=>notifyApp(s.appId,scope)), bar2.lastChild);
    }
    d.appendChild(bar); d.appendChild(bar2); w.appendChild(d);
    markLongAnswers(d);
  });
  }catch(e){
    const w = el('subs'); if(w) w.innerHTML = '<p class="hint">Could not load applications. Check connection and try again.</p>';
  }
}
function toggleAnswer(ans){
  if(!ans) return;
  ans.classList.toggle('open');
  const open = ans.classList.contains('open');
  ans.setAttribute('aria-expanded', open ? 'true' : 'false');
  const btn = ans.parentElement && ans.parentElement.querySelector('.ans-toggle');
  if(btn){ btn.textContent = open ? 'See less' : 'See more'; btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
}
function markLongAnswers(root){
  if(!root) return;
  root.querySelectorAll('.qa-row').forEach(row=>{
    const ans = row.querySelector('.ans');
    const btn = row.querySelector('.ans-toggle');
    if(!ans || !btn) return;
    const text = (ans.textContent || '').trim();
    // Show the toggle when the answer is clipped to the 4-line preview or is simply long.
    const clipped = ans.scrollHeight > ans.clientHeight + 2;
    btn.hidden = !(clipped || text.length > 260);
  });
}
async function setStatus(appId,st,scope=''){
  const noteEl = appEl('note_'+appId, scope);
  const emailEl = appEl('email_'+appId, scope);
  const discordEl = appEl('discord_'+appId, scope);
  const r = await fetch('/api/admin/applications/'+appId+'/status',{method:'POST',headers:headers(),body:JSON.stringify({status:st, adminNote: noteEl?noteEl.value:undefined, email: emailEl?emailEl.value:undefined, discordId: discordEl?discordEl.value:undefined})});
  const j = await r.json().catch(()=>({}));
  if(!r.ok){ alert(j.error||'Could not save the decision.'); return; }
  if(j.role && !j.role.assigned) alert('Decision saved, but the Discord role was not assigned:\n\n'+(j.role.error||'Unknown error')+'\n\nFix the ID or bot permissions, then click Grant role.');
  renderSubs(scope); renderApprovedPublic();
}

async function grantRole(appId,scope=''){
  const el = appEl('discord_'+appId, scope);
  const r = await fetch('/api/admin/applications/'+appId+'/role',{method:'POST',headers:headers(),body:JSON.stringify({discordId: el ? el.value : undefined})});
  const j = await r.json().catch(()=>({}));
  if(!r.ok){ alert(j.error||'Could not assign the role.'); return; }
  if(j.role && !j.role.assigned) alert('Role not assigned:\n\n'+(j.role.error||'Unknown error'));
  else alert('Discord role assigned.');
  renderSubs(scope);
}
async function aiDecision(appId, decision, scope=''){
  try{
    const r = await fetch('/api/admin/applications/'+appId+'/decision',{method:'POST',headers:headers(),body:JSON.stringify({decision})});
    const j = await r.json();
    if(!r.ok) throw new Error(j.error || 'AI unavailable');
    if(j.role && !j.role.assigned) alert('Decision saved, but the Discord role was not assigned:\n\n'+(j.role.error||'Unknown error')+'\n\nFix the ID or bot permissions, then click Grant role.');
    renderSubs(scope); renderApprovedPublic();
  }catch(err){ alert(err.message); }
}
async function summarizeApp(appId, btn, scope=''){
  const done = busyOn(btn, 'Summarizing');
  try{
    const r = await fetch('/api/admin/applications/'+appId+'/summarize',{method:'POST',headers:headers()});
    const j = await r.json();
    if(!r.ok) throw new Error(j.error || 'AI unavailable');
    await renderSubs(scope);
  }catch(err){ alert(err.message); }
  finally{ done(); }
}
async function delSub(appId, scope=''){
  await fetch('/api/admin/applications/'+appId,{method:'DELETE',headers:{'x-edit-code':editCode}});
  renderSubs(scope); renderApprovedPublic();
}
function setAppDateRange(mode, scope=''){
  const from = appEl('appDateFrom', scope), to = appEl('appDateTo', scope);
  if(!from || !to) return;
  const today = mstDateStr(new Date().toISOString());
  const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); const p=v=>String(v).padStart(2,'0'); return x.getUTCFullYear()+'-'+p(x.getUTCMonth()+1)+'-'+p(x.getUTCDate()); };
  if(mode === 'all'){ from.value = ''; to.value = ''; }
  else if(mode === 'today'){ from.value = today; to.value = today; }
  else if(mode === '7d'){ from.value = addDays(today, -6); to.value = today; }
  else if(mode === '30d'){ from.value = addDays(today, -29); to.value = today; }
  else if(mode === 'newest25'){ from.value = ''; to.value = ''; const sortEl = appEl('appSort', scope); if(sortEl) sortEl.value = 'newest'; }
  renderSubs(scope);
  if(mode === 'newest25'){
    // limit display to newest 25 by trimming after sort (handled in renderSubs via a flag)
    window.__newestLimit = 25;
    renderSubs(scope);
  } else {
    window.__newestLimit = 0;
  }
}
async function clearSubs(scope=''){
  if(!confirm('Delete ALL submissions?')) return;
  await fetch('/api/admin/applications',{method:'DELETE',headers:{'x-edit-code':editCode}});
  renderSubs(scope); renderApprovedPublic();
}
async function backupAll(scope=''){
  const r = await fetch('/api/admin/backup',{headers:{'x-edit-code':editCode}});
  if(!r.ok){ alert('Backup failed — unlock again.'); return; }
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([await r.text()],{type:'application/json'}));
  a.download='wigglesworth-backup-'+new Date().toISOString().slice(0,10)+'.json'; a.click();
  alert('Backup downloaded. Keep it — one click restores everything if the free host ever wipes.');
}
function exportCSV(scope=''){
  if(!adminCache.length){ alert('No submissions (unlock editor first)'); return; }
  const keySet=['appId','type','date','status','adminNote','aiSummary','aiSummaryAt'];
  adminCache.forEach(s=>Object.keys(s).forEach(k=>{ if(!keySet.includes(k)) keySet.push(k); }));
  const rows=[keySet.join(',')].concat(adminCache.map(s=>keySet.map(h=>`"${(s[h]||'').toString().replace(/"/g,'""')}"`).join(',')));
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}));
  a.download='wigglesworth-applications.csv'; a.click();
}

// ---- private tickets ----
let currentTicket = null;
let selectedTicketId = null;
let ticketAdminCache = [];
function threadHTML(t, staffMode){
  let h = `<div class="thread">`;
  (t.replies || []).forEach(m=>{
    h += `<div class="msg msg-${m.by==='staff'?'staff':'user'}"><span class="who">${esc(m.by==='staff'?'STAFF':(m.name||'YOU'))} · ${esc((m.at||'').slice(0,16).replace('T',' '))}</span>${esc(m.text)}</div>`;
  });
  return h + `</div>`;
}
async function submitTicket(e){
  e.preventDefault();
  const body = { name: $('t_name').value.trim(), subject: $('t_subject').value.trim(), message: $('t_message').value.trim() };
  if(!body.name || !body.subject || body.message.length < 10){ alert('Fill name, subject, and a message (10+ characters).'); return false; }
  const done = busyOn(e.target.querySelector('button[type=submit]'), 'Sending');
  try{
    const r = await fetch('/api/tickets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const j = await r.json();
    if(r.status===401){ openTicketSignin(); return false; }
    if(!r.ok) throw new Error(j.error||'Failed');
    $('ticketForm').style.display='none';
    $('ticketCreated').style.display='block';
    $('newTicketId').textContent = j.id;
    const note = $('ticketEmailNote');
    if(note){
      const to = j.email || (account && account.email) || 'your account address';
      note.textContent = j.mailConfigured === false
        ? 'Email delivery is off right now. Your ticket is saved to your account; keep this ID to check the thread.'
        : 'A ticket confirmation is on its way to ' + to + '. Staff replies will go there too.';
    }
  }catch(err){ alert(err.message); }
  finally{ done(); }
  return false;
}
function resetTicketForm(){ $('ticketForm').reset(); $('ticketForm').style.display='block'; $('ticketCreated').style.display='none'; }
function copyTicketId(){ const t=$('newTicketId').textContent; navigator.clipboard?.writeText(t); alert('Copied: '+t); }
function openTicketSignin(){ location.href='/signin?next='+encodeURIComponent('/#contact'); }
function openTicketFromUrl(){
  let id = '';
  try{ id = (new URLSearchParams(location.search).get('ticket') || '').trim().toUpperCase(); }catch{ return; }
  if(!/^TKT-[A-Z2-9]{6}$/.test(id) || !$('ticketInput')) return;
  $('ticketInput').value = id;
  checkTicket();
}
async function checkTicket(){
  const id = $('ticketInput').value.trim().toUpperCase();
  const box = $('ticketResult'); box.innerHTML='';
  if(!id) return;
  const done = busyOn(document.querySelector('.ticket-check .btn-confirm'), 'Opening');
  try{
    const r = await fetch('/api/tickets/'+encodeURIComponent(id));
    if(r.status===401){ openTicketSignin(); return; }
    if(!r.ok) throw 0;
    currentTicket = await r.json();
    renderUserThread();
  }catch{ box.innerHTML='<div class="status-box pending">No ticket found for <b>'+esc(id)+'</b></div>'; }
  finally{ done(); }
}
function renderUserThread(){
  const box = $('ticketResult');
  const t = currentTicket;
  const closed = t.status !== 'open';
  box.innerHTML = `<div class="status-box ${closed?'denied':'pending'}" style="margin-top:12px"><b>${esc(t.id)}</b> · ${esc(t.subject)} — <span class="status ${closed?'denied':'pending'}">${closed?'CLOSED':'OPEN'}</span></div>`
    + threadHTML(t,false)
    + (closed ? '<p class="hint">This ticket is closed. Open a new one if you need more help.</p>'
      : `<label>Reply</label><textarea id="t_reply" rows="3" placeholder="Write back…"></textarea><div class="row"><button class="btn-confirm" onclick="userReply()">Send reply</button></div>`);
}
async function userReply(){
  const text = $('t_reply').value.trim();
  if(!text) return;
  const r = await fetch('/api/tickets/'+currentTicket.id+'/reply',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})});
  const j = await r.json();
  if(r.status===401){ openTicketSignin(); return; }
  if(!r.ok){ alert(j.error||'Failed'); return; }
  const t2 = await (await fetch('/api/tickets/'+currentTicket.id)).json();
  currentTicket = t2; renderUserThread();
}
async function renderTickets(){
  const qr=($('ticketSearch').value||'');
  const q=qr.toLowerCase();
  const f=$('ticketFilter').value;
  const r = await fetch('/api/admin/tickets',{headers:{'x-edit-code':editCode}});
  const tj = await r.json().catch(()=>({}));
  if(!r.ok){ $('ticketList').innerHTML='<p class="hint">'+esc(tj.error||'Could not load tickets. Try again.')+'</p>'; $('ticketBadge').textContent=''; return; }
  ticketAdminCache = Array.isArray(tj) ? tj : [];
  const unread = ticketAdminCache.filter(t=>t.unread && t.status==='open').length;
  $('ticketBadge').textContent = unread || '';
  const shown = ticketAdminCache.filter(t=>{
    if(f==='open' && t.status!=='open') return false;
    if(f==='closed' && t.status!=='closed') return false;
    if(f==='unread' && !(t.unread && t.status==='open')) return false;
    if(q && !JSON.stringify(t).toLowerCase().includes(q)) return false;
    return true;
  });
  $('ticketCount').textContent = shown.length + ' of ' + ticketAdminCache.length;
  const w = $('ticketList'); w.innerHTML = shown.length?'':'<p class="hint">No matches.</p>';
  shown.forEach(t=>{
    const b=document.createElement('button'); b.className='ticket-row';
    b.innerHTML=`<b>${hi(t.id,qr)}</b>${t.unread&&t.status==='open'?' <span class="status pending">NEW</span>':''}<span style="flex:1"><b>${hi(t.subject,qr)}</b><br><span class="hint">${hi(t.name,qr)} · ${hi((t.updatedAt||'').slice(0,16).replace('T',' '),qr)} · ${t.replies.length} msg</span></span><span class="status ${t.status==='open'?'pending':'denied'}">${t.status.toUpperCase()}</span>`;
    b.onclick=()=>{ selectedTicketId=t.id; renderTicketThread(); };
    w.appendChild(b);
  });
  if(selectedTicketId) renderTicketThread();
}
function renderTicketThread(){
  const box = $('ticketThread');
  const t = ticketAdminCache.find(x=>x.id===selectedTicketId);
  if(!t){ box.innerHTML=''; return; }
  const closed = t.status!=='open';
  box.innerHTML = `<div class="submission"><b>${esc(t.id)}</b> — ${esc(t.subject)} <span class="hint">from ${esc(t.name)}${t.email ? ' · ' + esc(t.email) : ' · no email on file'} · ${esc(t.createdAt||'')}</span> <span class="status ${closed?'denied':'pending'}">${t.status.toUpperCase()}</span></div>`
    + threadHTML(t,true)
    + `<label>Reply as staff${closed?' (reopens the ticket)':''}</label><textarea id="t_staffReply" rows="3"></textarea>
    <div class="row"><button class="btn-confirm" onclick="staffReply()">Send</button>
    <button class="btn-small" id="aiBtn" onclick="suggestReply()">Draft with AI</button>
    ${closed?`<button class="btn-small" onclick="setTicketStatus('${t.id}','open')">Reopen</button>`:`<button class="btn-small" onclick="setTicketStatus('${t.id}','closed')">Close</button>`}
    <button class="btn-small" onclick="delTicket('${t.id}')">Delete</button></div>`;
}
async function suggestReply(){
  const btn = $('aiBtn');
  if(btn){ btn.disabled = true; btn.textContent = 'Thinking…'; }
  try{
    const r = await fetch('/api/admin/tickets/'+selectedTicketId+'/suggest',{method:'POST',headers:{'x-edit-code':editCode}});
    const j = await r.json();
    if(!r.ok) throw new Error(j.error || 'AI unavailable');
    $('t_staffReply').value = j.suggestion;
  }catch(err){ alert(err.message); }
  finally{ if(btn){ btn.disabled = false; btn.textContent = 'Draft with AI'; } }
}
async function staffReply(){
  const text = $('t_staffReply').value.trim();
  if(!text) return;
  const done = busyOn(document.querySelector('#ticketThread .btn-confirm'), 'Sending');
  try{
  const t = ticketAdminCache.find(x=>x.id===selectedTicketId);
  await fetch('/api/tickets/'+t.id+'/reply',{method:'POST',headers:headers(),body:JSON.stringify({text, staff:true})});
  if(t.status!=='open') await fetch('/api/admin/tickets/'+t.id+'/status',{method:'POST',headers:headers(),body:JSON.stringify({status:'open'})});
  await renderTickets();
  }finally{ done(); }
}
async function setTicketStatus(id,st){
  await fetch('/api/admin/tickets/'+id+'/status',{method:'POST',headers:headers(),body:JSON.stringify({status:st})});
  renderTickets();
}
async function delTicket(id){
  if(!confirm('Delete '+id+' and its whole thread?')) return;
  await fetch('/api/admin/tickets/'+id,{method:'DELETE',headers:{'x-edit-code':editCode}});
  if(selectedTicketId===id) selectedTicketId=null;
  renderTickets();
}

// ---- staff reports ----
let reportFiles = [];
let selectedReportId = null;
let reportAdminCache = [];
function evIsImg(u){ return /\.(png|jpg|gif|webp)$/i.test(u); }
function renderEvList(){
  const w = $('evList'); w.innerHTML = '';
  reportFiles.forEach((u, i)=>{
    const d = document.createElement('div');
    d.innerHTML = (evIsImg(u) ? `<img class="ev-thumb" src="${esc(u)}">` : `<p class="hint">🎬 ${esc(u.split('/').pop())}</p>`);
    const x = document.createElement('button'); x.className = 'btn-small'; x.type = 'button'; x.textContent = 'Remove';
    x.onclick = ()=>{ reportFiles.splice(i, 1); renderEvList(); };
    d.appendChild(x); w.appendChild(d);
  });
}
async function uploadEvidence(f){
  if(!/^(image|video)\//.test(f.type) && !/\.(png|jpg|jpeg|gif|webp|mp4|webm)$/i.test(f.name)){ $('evMsg').textContent = 'Pictures or MP4/WebM only.'; return; }
  if(f.size > 12 * 1024 * 1024){ $('evMsg').textContent = 'Too big — 12MB max each.'; return; }
  if(reportFiles.length >= 3){ $('evMsg').textContent = 'Max 3 files.'; return; }
  $('evMsg').textContent = 'Uploading…';
  try{
    const r = await fetch('/api/report-evidence',{method:'POST',headers:{'Content-Type':f.type||'application/octet-stream'},body:f});
    const j = await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(j.error || 'Upload failed');
    reportFiles.push(j.url); renderEvList();
    $('evMsg').textContent = '';
  }catch(err){ $('evMsg').textContent = err.message; }
}
async function submitReport(e){
  e.preventDefault();
  const body = { staffName: $('r_staff').value.trim(), reporter: $('r_name').value.trim(),
    details: $('r_details').value.trim(), files: reportFiles };
  if(!body.staffName || body.details.length < 20){ alert('Name the staff member and describe what happened (20+ characters).'); return false; }
  const done = busyOn(e.target.querySelector('button[type=submit]'), 'Sending');
  try{
    const r = await fetch('/api/reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const j = await r.json();
    if(!r.ok) throw new Error(j.error || 'Failed');
    $('reportForm').style.display = 'none';
    $('reportDone').style.display = 'block';
    $('newReportId').textContent = j.id;
  }catch(err){ alert(err.message); }
  finally{ done(); }
  return false;
}
function resetReportForm(){ $('reportForm').reset(); reportFiles = []; renderEvList(); $('reportForm').style.display = 'block'; $('reportDone').style.display = 'none'; }
function copyReportId(){ const t = $('newReportId').textContent; navigator.clipboard?.writeText(t); alert('Copied: ' + t); }
async function renderReports(){
  const qr = ($('reportSearch').value || '');
  const q = qr.toLowerCase();
  const f = $('reportFilter').value;
  const r = await fetch('/api/admin/reports',{headers:{'x-edit-code':editCode}});
  const rj = await r.json().catch(()=>({}));
  if(!r.ok){ $('reportList').innerHTML='<p class="hint">'+esc(rj.error||'Could not load reports. Try again.')+'</p>'; $('reportBadge').textContent=''; return; }
  reportAdminCache = Array.isArray(rj) ? rj : [];
  const open = reportAdminCache.filter(t => t.status === 'open').length;
  $('reportBadge').textContent = open || '';
  const shown = reportAdminCache.filter(t=>{
    if(f && t.status !== f) return false;
    if(q && !JSON.stringify(t).toLowerCase().includes(q)) return false;
    return true;
  });
  $('reportCount').textContent = shown.length + ' of ' + reportAdminCache.length;
  const w = $('reportList'); w.innerHTML = shown.length ? '' : '<p class="hint">No matches.</p>';
  shown.forEach(t=>{
    const b = document.createElement('button'); b.className = 'ticket-row';
    b.innerHTML = `<b>${hi(t.id, qr)}</b>${t.status === 'open' ? ' <span class="status pending">NEW</span>' : ''}<span style="flex:1"><b>re: ${hi(t.staffName, qr)}</b><br><span class="hint">by ${hi(t.reporter || 'Anonymous', qr)} · ${(t.files || []).length} file(s) · ${hi((t.updatedAt || '').slice(0, 16).replace('T', ' '), qr)}</span></span><span class="status ${t.status === 'open' ? 'pending' : 'denied'}">${t.status.toUpperCase()}</span>`;
    b.onclick = ()=>{ selectedReportId = t.id; renderReportThread(); };
    w.appendChild(b);
  });
  if(selectedReportId) renderReportThread();
}
function renderReportThread(){
  const box = $('reportThread');
  const t = reportAdminCache.find(x => x.id === selectedReportId);
  if(!t){ box.innerHTML = ''; return; }
  const closed = t.status !== 'open';
  let files = '';
  (t.files || []).forEach(u=>{
    files += evIsImg(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener"><img class="ev-thumb" src="${esc(u)}"></a>`
      : `<p><a href="${esc(u)}" target="_blank" rel="noopener">🎬 ${esc(u.split('/').pop())}</a></p>`;
  });
  box.innerHTML = `<div class="submission"><b>${esc(t.id)}</b> — re: <b>${esc(t.staffName)}</b> <span class="hint">from ${esc(t.reporter || 'Anonymous')} · ${esc(t.createdAt || '')}</span> <span class="status ${closed ? 'denied' : 'pending'}">${t.status.toUpperCase()}</span><br><br>${esc(t.details)}<br><br>${files}</div>`
    + `<label>Internal note (never shown publicly)</label><input value="${esc(t.adminNote || '')}" id="rnote_${esc(t.id)}" placeholder="e.g. checked logs, warned">`
    + `<div class="row"><button class="btn-small" id="rSaveNote">Save note</button>`
    + (closed ? `<button class="btn-small" onclick="setReportStatus('${t.id}','open')">Reopen</button>` : `<button class="btn-small" onclick="setReportStatus('${t.id}','closed')">Resolve</button>`)
    + `<button class="btn-small" onclick="delReport('${t.id}')">Delete</button></div>`;
  $('rSaveNote').onclick = async ()=>{
    const note = document.getElementById('rnote_' + t.id).value;
    await fetch('/api/admin/reports/' + t.id + '/status',{method:'POST',headers:headers(),body:JSON.stringify({adminNote:note})});
    renderReports();
  };
}
async function setReportStatus(id, st){
  await fetch('/api/admin/reports/' + id + '/status',{method:'POST',headers:headers(),body:JSON.stringify({status:st})});
  renderReports();
}
async function delReport(id){
  if(!confirm('Delete report ' + id + ' and its evidence forever?')) return;
  await fetch('/api/admin/reports/' + id,{method:'DELETE',headers:{'x-edit-code':editCode}});
  if(selectedReportId === id) selectedReportId = null;
  renderReports();
}

// ---- canva-lite visual editor ----
const DREG = {
  heroEyebrow:{label:'Hero eyebrow',text:true},
  appTitle:{label:'Main title',config:'title'},
  appSubtitle:{label:'Subtitle',config:'subtitle'},
  handNote:{label:'Handwritten note'},
  applyBtn:{label:'Apply button',text:true},
  heroHint:{label:'Hero hint',text:true},
  stat0:{label:'Stat chip 1',text:true},
  stat1:{label:'Stat chip 2',text:true},
  stat2:{label:'Stat chip 3',text:true},
  statusEyebrow:{label:'Decision eyebrow',text:true},
  statusTitle:{label:'Decision heading',text:true},
  acceptedEyebrow:{label:'Accepted eyebrow',text:true},
  acceptedTitle:{label:'Accepted heading',tab:'general',field:'e_approvedTitle'},
  faqEyebrow:{label:'FAQ eyebrow',text:true},
  faqTitle:{label:'FAQ heading',text:true},
  foot:{label:'Footer'},
  topText:{label:'Top text',tab:'texts',field:'e_top'},
  bottomText:{label:'Bottom text',tab:'texts',field:'e_bottom'},
  appRules:{label:'Rules box',tab:'texts',field:'e_rules'},
  announceBar:{label:'Announcement',tab:'announcements',field:'e_announce'},
};
let designOn=false, selectedKey=null, dragInfo=null, editingEl=false;
function registerCopyDesignTargets(){
  publicCopyTargets.forEach(t=>{
    if(!t || !t.el || !t.el.isConnected) return;
    t.el.dataset.dkey = t.key;
    if(!DREG[t.key]) DREG[t.key] = {
      label: t.label.slice(0, 38) || 'Page text', text: true,
      copyKey: t.key, copyKind: t.kind, responsiveCopy: true
    };
  });
}
function dEl(key){ try{ return document.querySelector('[data-dkey="'+CSS.escape(key)+'"]'); }catch{ return null; } }
function layoutOf(key){ return (config.layout && config.layout[key]) || {}; }
async function persistConfigQuiet(){
  await fetch('/api/admin/config',{method:'POST',headers:headers(),body:JSON.stringify(config, (key, value) => key === 'staffProfiles' ? undefined : value)});
}
function toggleDesign(){
  if(!unlocked) return;
  designOn=!designOn;
  document.body.classList.toggle('design-on',designOn);
  $('designToggle').textContent='Select & move on page: '+(designOn?'ON':'OFF');
  if(!designOn) dSelect(null);
}
document.addEventListener('pointerdown', e=>{
  if(!designOn || !unlocked || editingEl) return;
  if(e.target.closest('#dtoolbar') || e.target.closest('#editor') || e.target.closest('.dlg')) return;
  const t = e.target.closest('[data-dkey]');
  if(!t || !DREG[t.getAttribute('data-dkey')]) return;
  const key = t.getAttribute('data-dkey');
  if(window.matchMedia('(max-width: 640px)').matches && DREG[key].responsiveCopy){
    e.preventDefault(); dSelect(key); return;
  }
  e.preventDefault();
  dSelect(key);
  dragInfo = { key, sx: e.clientX, sy: e.clientY, moved: false, orig: layoutOf(key) };
  window.addEventListener('pointermove', dDragMove);
  window.addEventListener('pointerup', dDragEnd, { once: true });
}, true);
function dTransform(L, dx, dy){
  const t = [];
  if(dx || dy) t.push('translate(' + (dx || 0) + 'px,' + (dy || 0) + 'px)');
  if(L.rot) t.push('rotate(' + L.rot + 'deg)');
  const sx = L.sx || 1, sy = L.sy || 1;
  if(sx !== 1 || sy !== 1) t.push('scale(' + sx + ',' + sy + ')');
  return t.join(' ');
}
function dDragMove(e){
  if(!dragInfo) return;
  const dx = e.clientX - dragInfo.sx, dy = e.clientY - dragInfo.sy;
  if(Math.abs(dx) + Math.abs(dy) > 4) dragInfo.moved = true;
  if(!dragInfo.moved) return;
  const el = dEl(dragInfo.key); if(!el) return;
  const o = Object.assign({ dx: 0, dy: 0 }, dragInfo.orig);
  el.style.transform = dTransform(dragInfo.orig, o.dx + dx, o.dy + dy);
  dragInfo.nx = o.dx + dx; dragInfo.ny = o.dy + dy;
}
function dDragEnd(){
  window.removeEventListener('pointermove', dDragMove);
  if(dragInfo && dragInfo.moved) setLayout(dragInfo.key, { dx: Math.round(dragInfo.nx), dy: Math.round(dragInfo.ny) });
  dragInfo = null;
}
function setLayout(key, patch){
  config.layout = config.layout || {};
  config.layout[key] = Object.assign({}, config.layout[key] || {}, patch);
  persistConfigQuiet(); renderLayoutList();
}
function applyLayout(){
  renderLayoutList();
  if(!config.layout) return;
  const compact = window.matchMedia('(max-width: 640px)').matches;
  for(const key in config.layout){
    const el = dEl(key); if(!el || !DREG[key]) continue;
    const L = config.layout[key];
    if(L.hide){ el.style.display = 'none'; continue; }
    // Desktop drag offsets often collide with neighboring content on phones.
    // Keep copy in normal document flow at narrow widths; its text edits still apply.
    if(compact && DREG[key].responsiveCopy){
      el.style.transform = ''; el.style.fontSize = '';
      continue;
    }
    el.style.transform = dTransform(L, L.dx || 0, L.dy || 0);
    if(L.fs) el.style.fontSize = L.fs + 'px';
    if(L.text != null && el.children.length === 0) el.textContent = L.text;
  }
}
function dSelect(key){
  document.querySelectorAll('.dselected').forEach(s=>s.classList.remove('dselected'));
  selectedKey = key;
  const bar = $('dtoolbar');
  if(!key || !DREG[key]){ bar.style.display = 'none'; return; }
  const el = dEl(key);
  if(el) el.classList.add('dselected');
  $('dtName').textContent = DREG[key].label;
  $('dtEdit').style.display = (DREG[key].text || DREG[key].config) ? '' : 'none';
  $('dtTab').style.display = DREG[key].tab ? '' : 'none';
  const hidden = el && el.style.display === 'none';
  $('dtHide').textContent = hidden ? 'Unhide' : 'Hide';
  bar.style.display = 'flex';
}
function dEditText(){
  const def = DREG[selectedKey]; if(!def) return;
  if(def.tab){ dGotoTab(); return; }
  const el = dEl(selectedKey); if(!el) return;
  if(def.copyKind === 'placeholder'){
    const next = prompt('Edit placeholder text', el.getAttribute('placeholder') || '');
    if(next === null) return;
    config.copy = config.copy || {}; config.copy[def.copyKey] = next;
    el.setAttribute('placeholder', next);
    const field = $('copy_' + def.copyKey); if(field) field.value = next;
    markDirty(); return;
  }
  const original = el.textContent;
  editingEl = true;
  el.contentEditable = 'true'; el.focus();
  try{ document.execCommand('selectAll', false, null); }catch{}
  el.onblur = ()=>{
    el.contentEditable = 'false'; el.onblur = null; el.onkeydown = null; editingEl = false;
    const v = el.textContent.trim();
    if(def.copyKey){
      config.copy = config.copy || {};
      config.copy[def.copyKey] = v;
      const field = $('copy_' + def.copyKey);
      if(field) field.value = v;
      markDirty();
    }
    else if(def.config){
      config[def.config] = v;
      const field = def.config === 'title' ? $('e_title') : def.config === 'subtitle' ? $('e_subtitle') : null;
      if(field) field.value = v;
      markDirty();
    }
    else {
      const cur = layoutOf(selectedKey);
      const patch = { text: v };
      if(cur.orig === undefined && cur.text === undefined) patch.orig = el.getAttribute('data-orig') || '';
      setLayout(selectedKey, patch);
    }
  };
  el.onkeydown = (e)=>{
    if(e.key === 'Enter' && def.copyKey){ e.preventDefault(); return; }
    if(e.key === 'Escape'){
      e.preventDefault(); el.textContent = original; el.contentEditable = 'false';
      el.onblur = null; el.onkeydown = null; editingEl = false;
    }
  };
}
function dSize(d){
  const el = dEl(selectedKey); if(!el) return;
  const cur = Math.round(parseFloat(getComputedStyle(el).fontSize) || 16);
  const fs = Math.min(96, Math.max(10, cur + d));
  el.style.fontSize = fs + 'px';
  setLayout(selectedKey, { fs });
}
function dRotate(d){
  const el = dEl(selectedKey); if(!el) return;
  const cur = layoutOf(selectedKey);
  let rot = ((cur.rot || 0) + d) % 360;
  el.style.transform = dTransform(Object.assign({}, cur, { rot }), cur.dx || 0, cur.dy || 0);
  setLayout(selectedKey, { rot });
}
function dScale(f){
  const el = dEl(selectedKey); if(!el) return;
  const cur = layoutOf(selectedKey);
  const cl = v => Math.min(3, Math.max(0.3, Math.round(v * 100) / 100));
  const patch = { sx: cl((cur.sx || 1) * f), sy: cl((cur.sy || 1) * f) };
  el.style.transform = dTransform(Object.assign({}, cur, patch), cur.dx || 0, cur.dy || 0);
  setLayout(selectedKey, patch);
}
function dStretch(axis, d){
  const el = dEl(selectedKey); if(!el) return;
  const cur = layoutOf(selectedKey);
  const k = axis === 'x' ? 'sx' : 'sy';
  const v = Math.min(4, Math.max(0.2, Math.round(((cur[k] || 1) + d) * 100) / 100));
  const patch = {}; patch[k] = v;
  el.style.transform = dTransform(Object.assign({}, cur, patch), cur.dx || 0, cur.dy || 0);
  setLayout(selectedKey, patch);
}
function dToggleHide(){
  const el = dEl(selectedKey); if(!el) return;
  config.layout = config.layout || {};
  if(el.style.display === 'none'){
    const cur = config.layout[selectedKey] || {};
    delete cur.hide;
    if(Object.keys(cur).length) config.layout[selectedKey] = cur;
    else delete config.layout[selectedKey];
    persistConfigQuiet(); renderLayoutList();
    el.style.display = '';
    applyLayout();
  } else {
    el.style.display = 'none';
    setLayout(selectedKey, { hide: true });
  }
  dSelect(null);
}
function dResetEl(){
  const key = selectedKey; if(!key) return;
  const el = dEl(key);
  const L = layoutOf(key);
  if(el){
    el.style.transform = ''; el.style.fontSize = ''; el.style.display = '';
    if(L.text != null && L.orig != null && el.children.length === 0) el.textContent = L.orig;
  }
  if(DREG[key] && DREG[key].copyKey){
    config.copy = config.copy || {};
    delete config.copy[DREG[key].copyKey];
    const target = publicCopyTargets.find(t=>t.key === DREG[key].copyKey);
    if(target && target.el) target.el.textContent = target.value;
    const field = $('copy_' + DREG[key].copyKey);
    if(field && target) field.value = target.value;
    markDirty();
  }
  if(config.layout){ delete config.layout[key]; persistConfigQuiet(); renderLayoutList(); }
  dSelect(null);
}
function dGotoTab(){
  const def = DREG[selectedKey]; if(!def || !def.tab) return;
  const btn = document.querySelector('.tabs button[data-tab="' + def.tab + '"]');
  if(btn) switchTab(def.tab, btn);
  const f = $(def.field);
  if(f){ f.focus(); f.classList.add('dflash'); setTimeout(()=>f.classList.remove('dflash'), 1600); }
}
async function resetLayout(){
  if(!confirm('Reset every moved, resized and hidden item?')) return;
  config.layout = {};
  await persistConfigQuiet();
  location.reload();
}
function renderLayoutList(){
  const w = $('layoutList'); if(!w) return;
  const keys = config.layout ? Object.keys(config.layout) : [];
  if(!keys.length){ w.innerHTML = '<p class="hint">Nothing moved yet. Turn on design mode above and drag things.</p>'; return; }
  w.innerHTML = '';
  keys.forEach(k=>{
    const L = config.layout[k];
    const div = document.createElement('div'); div.className = 'decor-item';
    const parts = [];
    if(L.hide) parts.push('hidden');
    if(L.dx || L.dy) parts.push('moved');
    if(L.fs) parts.push(L.fs + 'px');
    if(L.rot) parts.push('rot ' + L.rot + '°');
    if((L.sx && L.sx !== 1) || (L.sy && L.sy !== 1)) parts.push('scale ' + (L.sx || 1) + '×' + (L.sy || 1));
    if(L.text != null) parts.push('reworded');
    div.innerHTML = '<b>' + esc((DREG[k] && DREG[k].label) || k) + '</b> <span class="hint">' + parts.join(' · ') + '</span>';
    const row = document.createElement('div'); row.className = 'row';
    const b1 = document.createElement('button'); b1.className = 'btn-small'; b1.textContent = 'Select';
    b1.onclick = ()=>{ dSelect(k); const el = dEl(k); if(el) el.scrollIntoView({ block: 'center' }); };
    const b2 = document.createElement('button'); b2.className = 'btn-small'; b2.textContent = 'Reset';
    b2.onclick = ()=>{ dSelect(k); dResetEl(); };
    row.append(b1, b2); div.appendChild(row); w.appendChild(div);
  });
}
let layoutResizeTimer = null;
window.addEventListener('resize', ()=>{
  clearTimeout(layoutResizeTimer);
  layoutResizeTimer = setTimeout(applyLayout, 90);
}, { passive: true });
// stash originals once so Reset can restore reworded text
document.addEventListener('pointerdown', e=>{
  if(!designOn || !unlocked) return;
  const t = e.target.closest && e.target.closest('[data-dkey]');
  if(!t) return;
  const k = t.getAttribute('data-dkey');
  if(!t.getAttribute('data-orig') && t.children.length === 0) t.setAttribute('data-orig', t.textContent);
}, true);

// ---- floating decor ----
function renderDecor(){
  const layer=$('stickerLayer'); layer.innerHTML='';
  (config.decor||[]).forEach(d=>{
    const el=document.createElement('div');
    el.className='sticker'+(unlocked?' editable':'')+(selectedDecor===d.id?' selected':'');
    el.dataset.id=d.id;
    el.style.left=(d.x??80)+'%'; el.style.top=(d.y??20)+'%';
    el.style.width=(d.w||160)+'px';
    el.style.transform=`rotate(${d.r||0}deg)`;
    el.style.zIndex=d.z||5; el.style.opacity=d.o??1;
    if(d.kind==='text'){
      const t=document.createElement('div'); t.className='txt';
      t.textContent=d.text||'Hello!'; t.style.color=d.color||'#fff'; t.style.fontSize=(d.fontSize||28)+'px';
      el.appendChild(t);
    } else {
      const im=document.createElement('img'); im.src=d.src; im.draggable=false; el.appendChild(im);
    }
    if(unlocked){
      el.addEventListener('pointerdown',e=>startDrag(e,d.id));
      el.addEventListener('click',e=>{ e.stopPropagation(); selectedDecor=d.id; renderDecor(); renderDecorList(); });
    }
    layer.appendChild(el);
  });
  renderDecorList();
}
function startDrag(e,id){
  e.preventDefault(); e.stopPropagation();
  selectedDecor=id;
  const d=config.decor.find(x=>x.id===id); if(!d) return;
  renderDecorList();
  document.querySelectorAll('.sticker').forEach(s=>s.classList.toggle('selected',s.dataset.id==String(id)));
  dragState={id,sx:e.clientX,sy:e.clientY,ox:d.x,oy:d.y};
  window.addEventListener('pointermove',onDragMove);
  window.addEventListener('pointerup',onDragEnd,{once:true});
}
function onDragMove(e){
  if(!dragState) return;
  const d=config.decor.find(x=>x.id===dragState.id); if(!d) return;
  d.x=Math.min(95,Math.max(-5,dragState.ox+(e.clientX-dragState.sx)/window.innerWidth*100));
  d.y=Math.min(98,Math.max(0,dragState.oy+(e.clientY-dragState.sy)/window.innerHeight*100));
  const el=document.querySelector(`.sticker[data-id="${CSS.escape(String(d.id))}"]`);
  if(el){ el.style.left=d.x+'%'; el.style.top=d.y+'%'; }
}
async function onDragEnd(){
  window.removeEventListener('pointermove',onDragMove);
  dragState=null;
  await saveDecorQuiet();
}
async function saveDecorQuiet(){
  await fetch('/api/admin/config',{method:'POST',headers:headers(),body:JSON.stringify(config, (key, value) => key === 'staffProfiles' ? undefined : value)});
}
function addUrlSticker(){
  const v=$('e_decorUrl').value.trim();
  if(!v){ alert('Paste an image link first'); return; }
  config.decor.push({id:Date.now(),kind:'img',src:v,x:70,y:20,w:180,r:0,o:1,z:5});
  $('e_decorUrl').value='';
  renderDecor();
}
function addTextSticker(){
  const t=prompt('Text for floating sticker:','Wigglesworth!')||'Hello!';
  config.decor.push({id:Date.now(),kind:'text',text:t,color:'#ffffff',fontSize:32,x:70,y:30,w:220,r:-8,o:1,z:5});
  renderDecor();
}
function delDecor(id){ if(!confirm('Remove this decor?')) return; config.decor=config.decor.filter(d=>d.id!==id); if(selectedDecor===id) selectedDecor=null; renderDecor(); }
function renderDecorList(){
  const w=$('decorList'); if(!w) return;
  if(!config.decor.length){ w.innerHTML='<p class="hint">No floating items yet.</p>'; return; }
  w.innerHTML='';
  config.decor.forEach(d=>{
    const div=document.createElement('div'); div.className='decor-item';
    const title=d.kind==='text'?(d.text||'text').slice(0,24):'Picture';
    div.innerHTML=`<b>${esc(title)}</b> ${selectedDecor===d.id?'(selected — drag it on page)':''}<br>
      <span class="hint">Size</span><input type="range" min="30" max="600" value="${d.w||160}" oninput="decorSet(${d.id},'w',+this.value)">
      <span class="hint">Rotate: <span id="rv_${d.id}">${d.r||0}</span>°</span><input type="range" min="-180" max="180" value="${d.r||0}" oninput="decorSet(${d.id},'r',+this.value);document.getElementById('rv_${d.id}').textContent=this.value">
      <span class="hint">Opacity</span><input type="range" min="20" max="100" value="${Math.round((d.o??1)*100)}" oninput="decorSet(${d.id},'o',this.value/100)">`+
      (d.kind==='text'?`<input value="${esc(d.text||'')}" oninput="decorText(${d.id},this.value)" placeholder="Sticker text"><div class="row"><input type="color" value="${d.color||'#ffffff'}" onchange="decorSet(${d.id},'color',this.value)" style="flex:1"><input type="number" min="12" max="120" value="${d.fontSize||28}" onchange="decorSet(${d.id},'fontSize',+this.value)" style="flex:1"></div>`:'')+
      `<div class="row"><button class="btn-small" onclick="decorFront(${d.id})">Bring forward</button><button class="btn-small" onclick="delDecor(${d.id})">Delete</button></div>`;
    w.appendChild(div);
  });
}
function decorSet(id,k,v){ const d=config.decor.find(x=>x.id===id); if(!d) return; d[k]=v; renderDecor(); clearTimeout(window.__dt); window.__dt=setTimeout(saveDecorQuiet,600); }
function decorText(id,v){ const d=config.decor.find(x=>x.id===id); if(!d) return; d.text=v; renderDecor(); clearTimeout(window.__dt); window.__dt=setTimeout(saveDecorQuiet,600); }
function decorFront(id){ const d=config.decor.find(x=>x.id===id); if(!d) return; const m=Math.max(5,...config.decor.map(x=>x.z||5)); d.z=m+1; renderDecor(); }

let pageReady = false, minTime = false, loadPct = 0, loadTarget = 0, loadShown = 0, loadRaf = null;
function setStage(pct, text){
  if(pct < loadTarget) pct = loadTarget;
  loadTarget = pct; loadPct = pct;
  const txt = $('loadtxt');
  if(txt && text && txt.textContent !== text){
    txt.textContent = text;
    txt.classList.remove('swap'); void txt.offsetWidth; txt.classList.add('swap');
  }
  if(!loadRaf) loadRaf = requestAnimationFrame(tickStage);
}
function tickStage(){
  loadShown += (loadTarget - loadShown) * 0.14;
  if(Math.abs(loadTarget - loadShown) < 0.5) loadShown = loadTarget;
  const bar = $('loadfill'), num = $('loadpct');
  if(bar) bar.style.width = loadShown + '%';
  if(num) num.textContent = Math.round(loadShown);
  loadRaf = loadShown < loadTarget ? requestAnimationFrame(tickStage) : null;
}
function maybeOpenLoader(){ if(pageReady && minTime) openLoader(); }

// Brief minimum so the intro registers; progress itself is event-driven
// (setStage targets: 12 start, 35 contacting, 55 visuals, 70 roles, 92 polish).
const LOADER_MIN_MS = 1500;
function showLoadError(){
  openLoader();
  document.body.style.overflow = '';
  let box = $('loadError');
  if(!box){
    box = document.createElement('div');
    box.id = 'loadError';
    box.className = 'panel';
    const main = document.querySelector('.main');
    if(main) main.prepend(box);
    else document.body.prepend(box);
  }
  box.innerHTML = `<div class="eyebrow">Connection trouble</div>`
    + `<h2 style="margin:4px 0 6px">Couldn't reach the server</h2>`
    + `<p class="hint">Check your connection, turn off any VPN or adblocker for this site, or try mobile data — school and public WiFi sometimes block game sites. Then retry.</p>`
    + `<div class="row"><button class="btn-confirm" onclick="location.reload()">Retry</button></div>`;
  try{ box.scrollIntoView({ behavior:'smooth' }); }catch{}
}
function openLoader(){
  const l = document.getElementById('loader');
  if(!l || l.classList.contains('open')) return;
  setStage(100, 'Ready');
  l.classList.add('open');
  document.body.style.overflow = '';
  setTimeout(()=>{ l.style.display = 'none'; }, 1600);
}
setTimeout(()=>{ minTime = true; maybeOpenLoader(); }, LOADER_MIN_MS);
setTimeout(()=>{ if(!pageReady) openLoader(); }, 120000);
window.addEventListener('load', ()=>setStage(55, 'Waking the visuals…'));
window.addEventListener('DOMContentLoaded', ()=>{
  document.body.style.overflow = 'hidden';
  setStage(12, 'Waking the server…');
  $('editor').addEventListener('input', markDirty);
  $('editor').addEventListener('change', markDirty);
  const dz = $('evdrop'), fz = $('r_files');
  if(dz && fz){
    dz.addEventListener('click', ()=>fz.click());
    fz.addEventListener('change', ()=>{
      for(const f of fz.files) uploadEvidence(f);
      fz.value = '';
    });
    ['dragover','dragenter'].forEach(ev=>dz.addEventListener(ev, e=>{ e.preventDefault(); dz.classList.add('hot'); }));
    ['dragleave','drop'].forEach(ev=>dz.addEventListener(ev, e=>{ e.preventDefault(); dz.classList.remove('hot'); }));
    dz.addEventListener('drop', e=>{
      const fs = e.dataTransfer && e.dataTransfer.files;
      for(const f of (fs || [])) uploadEvidence(f);
    });
  }
  window.addEventListener('beforeunload', e=>{
    if(unlocked && editorDirty){
      try{
        collectEditor();
        fetch('/api/admin/config',{method:'POST',headers:headers(),body:JSON.stringify(config, (key, value) => key === 'staffProfiles' ? undefined : value),keepalive:true}).catch(()=>{});
      }catch{}
      e.preventDefault();
    }
  });
  fetchAccount();
  initStaffSession()
    .then(()=>fetchConfig())
    .then(()=>{ pageReady = true; maybeOpenLoader(); openTicketFromUrl(); })
    .catch(()=>{ pageReady = true; setTimeout(()=>sendDiag(true), 2500); maybeOpenLoader(); });
  try{
    // Clear any stale Discord-link leftovers from the old build.
    localStorage.removeItem('link_token'); localStorage.removeItem('link_user');
    if(location.hash === '#linked') history.replaceState(null, '', location.pathname);
    if(/(^|[?&])linked=error($|&)/.test(location.search)) history.replaceState(null, '', location.pathname);
  }catch{}
  $('codeInput').addEventListener('keydown',e=>{ if(e.key==='Enter') checkCode(); });
  $('statusInput').addEventListener('keydown',e=>{ if(e.key==='Enter') checkStatus(); });
  $('ticketInput')?.addEventListener('keydown',e=>{ if(e.key==='Enter') checkTicket(); });
  ['e_bannerFile','e_logoFile','e_bgFile','e_inlineFile'].forEach(id=>{
    $(id)?.addEventListener('change',e=>{
      const f=e.target.files[0]; if(!f) return;
      fileToDataUrl(f,url=>{
        if(id==='e_bannerFile') config.bannerImage=url;
        else if(id==='e_logoFile') config.logoImage=url;
        else if(id==='e_bgFile') config.backgroundImage=url;
        else { inlineDataUrl=url; $('p_inline').src=url; $('p_inline').style.display='block'; return; }
        syncImgPreviews();
      });
    });
  });
  $('e_decorFile')?.addEventListener('change',e=>{
    const f=e.target.files[0]; if(!f) return;
    fileToDataUrl(f,url=>{ config.decor.push({id:Date.now(),kind:'img',src:url,x:65,y:25,w:200,r:0,o:1,z:5}); e.target.value=''; renderDecor(); alert('Added! Now drag it anywhere.'); });
  });
  ['restoreFile','restoreFile_staff'].forEach(id=>{
    $(id)?.addEventListener('change',e=>{
      const f=e.target.files[0]; if(!f) return;
      const rd=new FileReader();
      rd.onload=async ()=>{
        try{
          const r=await fetch('/api/admin/restore',{method:'POST',headers:headers(),body:rd.result});
          const j=await r.json();
          if(!r.ok) throw new Error(j.error||'Restore failed');
          e.target.value='';
          await fetchConfig();
          alert('Restored! '+j.submissions+' applications back.');
        }catch(err){ alert(err.message); }
      };
      rd.readAsText(f);
    });
  });
  ['e_bannerUrl','e_logoUrl','e_bgUrl'].forEach(id=>{
    $(id)?.addEventListener('input',e=>{
      const v=e.target.value.trim(); if(!v) return;
      if(id==='e_bannerUrl') config.bannerImage=v;
      if(id==='e_logoUrl') config.logoImage=v;
      if(id==='e_bgUrl') config.backgroundImage=v;
      syncImgPreviews();
    });
  });
});
