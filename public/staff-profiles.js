/* Public team cards and the existing authenticated workspace editor. */
window.StaffProfiles = (() => {
  const byId = id => document.getElementById(id);
  const node = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const ICONS = {
    youtube:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.2 31.2 0 0 0 0 12a31.2 31.2 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.2 31.2 0 0 0 24 12a31.2 31.2 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.2 3.6-6.2 3.6Z"/></svg>',
    tiktok:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.7 5.1A5.8 5.8 0 0 0 15.3 1.5h-3.2v13.9a2.6 2.6 0 1 1-2.1-2.55v-3.2a5.8 5.8 0 1 0 5.3 5.77V8.9a8.9 8.9 0 0 0 4.4 1.3V7a5.8 5.8 0 0 1-3-1.9Z"/></svg>',
    instagram:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.1"/><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none"/></g></svg>',
    discord:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20.3 4.4A19.8 19.8 0 0 0 15.4 2.9l-.6 1.3a18.3 18.3 0 0 0-5.5 0l-.6-1.3A19.8 19.8 0 0 0 3.7 4.4C.5 9.1-.3 13.6.1 18a19.9 19.9 0 0 0 6 3.1l1.3-2.1a12.8 12.8 0 0 1-2.1-1c.2-.1.3-.2.5-.3a14.1 14.1 0 0 0 12 0l.5.3a12.8 12.8 0 0 1-2.1 1l1.3 2.1a19.9 19.9 0 0 0 6-3.1c.5-5.2-.8-9.6-3.2-13.6ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.5 8 10.5s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>',
    x:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23 22h-6.3l-4.9-6.4L6.2 22H3l7.3-8.4L2.7 2h6.4l4.4 5.8L18.9 2Zm-1.1 18h1.7L7.1 3.9H5.3L17.8 20Z"/></svg>',
    twitch:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4 3h16v11l-4 4h-3l-3 3v-3H4V3Zm2 2v9h3v2.6L11.6 14H17l1-1V5H6Zm6 2h2v5h-2V7Zm4 0h2v5h-2V7Z"/></svg>',
    github:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 .8a11.2 11.2 0 0 0-3.5 21.8c.6.1.8-.2.8-.5v-2c-3.1.7-3.8-1.3-3.8-1.3-.5-1.3-1.2-1.6-1.2-1.6-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 1.7 2.6 1.2 3.2.9.1-.7.4-1.2.7-1.5-2.5-.3-5.1-1.2-5.1-5.5 0-1.2.4-2.2 1.1-3-.1-.3-.5-1.4.1-2.9 0 0 .9-.3 3.1 1.1a10.8 10.8 0 0 1 5.6 0c2.1-1.4 3.1-1.1 3.1-1.1.6 1.5.2 2.6.1 2.9.7.8 1.1 1.8 1.1 3 0 4.3-2.6 5.2-5.1 5.5.4.4.8 1.1.8 2.2v3.3c0 .3.2.6.8.5A11.2 11.2 0 0 0 12 .8Z"/></svg>',
    globe:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3.5 9h17M3.5 15h17M12 3c2.4 2.4 3.6 5.4 3.6 9s-1.2 6.6-3.6 9c-2.4-2.4-3.6-5.4-3.6-9S9.6 5.4 12 3Z"/></g></svg>'
  };
  const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 5.2v13.6L19 12 8 5.2Z"/></svg>';
  function socialIcon(label) {
    const key = String(label || '').toLowerCase().replace(/[^a-z]/g, '');
    if (key.includes('youtube')) return ICONS.youtube;
    if (key.includes('tiktok')) return ICONS.tiktok;
    if (key.includes('instagram')) return ICONS.instagram;
    if (key.includes('discord')) return ICONS.discord;
    if (['x', 'twitter'].includes(key)) return ICONS.x;
    if (key.includes('twitch')) return ICONS.twitch;
    if (key.includes('github')) return ICONS.github;
    return ICONS.globe;
  }
  function render() {
    const section = byId('team'), grid = byId('teamGrid');
    if (!section || !config) return;
    const members = (config.staffProfiles || []).filter(p => p.visible !== false);
    section.hidden = !members.length; grid.replaceChildren();
    let podium=byId('teamPodium');if(!podium){podium=node('div','','team-podium');podium.id='teamPodium';podium.setAttribute('aria-label','Featured leadership');grid.before(podium);}podium.replaceChildren();
    members.forEach(p => {
      const card = node('article', '', 'team-card');
      const accent = /^#[0-9a-f]{6}$/i.test(p.glowColor || '') ? p.glowColor : '#c9a86a';
      card.style.setProperty('--team-accent', accent);
      if(p.banner) { const img=node('img','','team-banner');img.src=p.banner;img.alt='';img.loading='lazy';card.prepend(img);card.classList.add('team-has-banner'); }
      if(p.cardSize === 'large') card.classList.add('team-card-large');
      if(p.featured) { card.classList.add('team-featured'); card.style.setProperty('--team-glow', accent); }
      const avatarRing = node('span', '', 'team-avatar-ring');
      if (p.photo) { const img = node('img', '', 'team-avatar'); img.src = p.photo; img.alt = ''; img.loading = 'lazy'; img.width = 92; img.height = 92; avatarRing.append(img); }
      else avatarRing.append(node('span', p.name.slice(0, 1).toUpperCase(), 'team-avatar team-avatar-fallback'));
      card.append(avatarRing);
      card.append(node('h3', p.name), node('p', p.role || 'Wigglesworth Team', 'team-role'));
      const badges = node('div', '', 'team-badges');
      (p.badges || []).forEach(b => {
        const badge = node('span', '', 'team-badge');
        if (b.image) {
          const img = node('img'); img.src = b.image; img.alt = ''; img.loading = 'lazy';
          badge.classList.add('team-badge-icon'); badge.setAttribute('role', 'img'); badge.setAttribute('aria-label', b.label); badge.title = b.label;
          badge.append(img);
        } else badge.append(document.createTextNode(b.label));
        badges.append(badge);
      });
      if (badges.children.length) card.append(badges);
      if (p.bio) card.append(node('p', p.bio, 'team-bio'));
      if (p.socials?.length) {
        const links = node('nav', '', 'team-socials'); links.setAttribute('aria-label', p.name + ' social links');
        p.socials.forEach(s => {
          const a = node('a', '', 'team-social'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
          a.setAttribute('aria-label', p.name + ' on ' + s.label + ' (opens in new tab)'); a.title = s.label;
          const icon = node('span', '', 'team-social-icon'); icon.innerHTML = socialIcon(s.label); a.append(icon); links.append(a);
        });
        card.append(links);
      }
      if(p.clip?.url) {
        const play=node('button','','team-more team-player');play.type='button';play.setAttribute('aria-label','Play '+p.name+' clip');
        const art=node('span','','team-player-art');art.innerHTML=PLAY_ICON;
        const copy=node('span','','team-player-copy');copy.append(node('strong','Watch the clip'),node('small','A moment in Wigglesworth'));
        const action=node('span','','team-player-action');action.innerHTML=PLAY_ICON;
        play.append(art,copy,action);play.onclick=()=>playClip(p,play);card.append(play);card.classList.add('team-has-clip');
        card.addEventListener('click',e=>{if(!e.target.closest('a,button'))playClip(p,play);});
      }
      let frame = 0;
      card.addEventListener('pointermove', event => {
        if (!matchMedia('(hover:hover) and (pointer:fine)').matches || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
        const r = card.getBoundingClientRect(); cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => { card.style.setProperty('--rx', (-(event.clientY-r.top-r.height/2)/r.height*8)+'deg'); card.style.setProperty('--ry', ((event.clientX-r.left-r.width/2)/r.width*8)+'deg'); });
      });
      card.addEventListener('pointerleave', () => { cancelAnimationFrame(frame); card.style.setProperty('--rx','0deg'); card.style.setProperty('--ry','0deg'); });
      if(['left','center','right'].includes(p.placement)){card.classList.add('team-podium-'+p.placement);podium.append(card);}else grid.append(card);
    });
    podium.hidden=!podium.children.length;grid.hidden=!grid.children.length;
  }
  function editor() {
    const list = byId('teamEditorList'); if (!list || !config) return;
    list.replaceChildren();
    (config.staffProfiles || []).forEach((p,i) => {
      const row = node('div', '', 'team-editor-row'); row.append(node('span', p.name + (p.visible === false ? ' · Hidden' : '')));
      const edit = node('button', 'Edit', 'btn-small'); edit.type = 'button'; edit.onclick = () => editProfile(p); row.append(edit); list.append(row);
      for(const [label,delta] of [['Move up',-1],['Move down',1]]) { const b=node('button',delta<0?'↑':'↓','btn-small'); b.type='button';b.setAttribute('aria-label',label+' '+p.name); b.disabled=i+delta<0 || i+delta>=config.staffProfiles.length; b.onclick=()=>move(p.id,delta); row.append(b); }
    });
    if (!list.children.length) list.append(node('p', 'No staff cards yet. Add your first profile below.', 'hint'));
  }
  let editing = 'new';
  function playClip(p,trigger) {
    const dialog=node('dialog','','team-clip-dialog');dialog.setAttribute('aria-label',p.name+' clip');
    const close=node('button','Close ×','team-more');close.type='button';close.onclick=()=>dialog.close();dialog.append(close,node('h2',p.name+' · a moment in Wigglesworth'));
    if(p.clip.kind==='youtube' && /^[\w-]{11}$/.test(p.clip.youtubeId || '')) {
      const frame=node('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+p.clip.youtubeId+'?autoplay=1&rel=0&start='+Math.max(0,Number(p.clip.start)||0);frame.title=p.name+' YouTube clip';frame.referrerPolicy='strict-origin-when-cross-origin';frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;dialog.append(frame);
      dialog.append(node('p','If this video cannot be embedded, open it on YouTube.','hint'));const a=node('a','Open on YouTube ↗','team-more');a.href=p.clip.url;a.target='_blank';a.rel='noopener noreferrer';dialog.append(a);
    } else {const video=node('video');video.src=p.clip.url;video.controls=true;video.playsInline=true;video.autoplay=true;video.preload='metadata';video.addEventListener('loadedmetadata',()=>{video.currentTime=Math.min(Number(p.clip.start)||0,Number.isFinite(video.duration)?video.duration:86400);});video.addEventListener('error',()=>{notice.textContent='The clip could not load yet. Recently uploaded videos may take a minute to become available.';});const notice=node('p','','hint');dialog.append(video,notice);}
    dialog.addEventListener('close',()=>{dialog.querySelector('video')?.pause();dialog.querySelector('iframe')?.remove();dialog.remove();if(trigger.isConnected)trigger.focus();});
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
    document.body.append(dialog);dialog.showModal();close.focus();
  }
  async function move(id,delta) {
    const ids=config.staffProfiles.map(p=>p.id), i=ids.indexOf(id); [ids[i],ids[i+delta]]=[ids[i+delta],ids[i]];
    try { const r=await fetch('/api/admin/staff-profile-order',{method:'POST',headers:headers(),body:JSON.stringify({ids})});const j=await r.json();if(!r.ok)throw Error(j.error);config.staffProfiles=j.profiles;render();editor();byId('teamMessage').textContent='Profile order saved.'; } catch(e){byId('teamMessage').textContent=e.message;}
  }
  let badgeDraft = [];
  function badgeEditor() {
    const list = byId('teamBadgeList'); list.replaceChildren();
    badgeDraft.forEach((badge, i) => {
      const row = node('div', '', 'team-badge-edit');
      if (badge.image) { const preview = node('img'); preview.src = badge.image; preview.alt = 'Badge preview'; row.append(preview); }
      const label = node('input'); label.value = badge.label; label.maxLength = 40; label.placeholder = 'Badge name'; label.setAttribute('aria-label','Badge '+(i+1)+' name'); label.oninput = () => badge.label = label.value;
      const file = node('input'); file.type = 'file'; file.accept = 'image/png,image/jpeg,image/webp'; file.setAttribute('aria-label','Choose image for badge '+(i+1));
      file.onchange = async () => { if (!file.files[0]) return; try { badge.image = await imageData(file.files[0], 96, false); badgeEditor(); } catch(e) { byId('teamMessage').textContent = e.message; } };
      const remove = node('button','Remove','btn-small'); remove.type = 'button'; remove.onclick = () => { badgeDraft.splice(i,1); badgeEditor(); };
      row.append(label,file,remove); list.append(row);
    });
    byId('teamAddBadge').disabled = badgeDraft.length >= 8;
  }
  function addBadge() { if (badgeDraft.length < 8) { badgeDraft.push({label:'',image:''}); badgeEditor(); } }
  function editProfile(p = {}) {
    editing = p.id || 'new'; const form = byId('teamEditForm'); form.hidden = false;
    for (const key of ['name','role','bio','photo','details','banner']) byId('team_'+key).value = p[key] || '';
    byId('team_placement').value=p.placement || 'team';byId('team_cardSize').value=p.cardSize || 'standard';byId('team_featured').checked=!!p.featured;byId('team_glowColor').value=p.glowColor || '#99d8f5';
    bannerPreview();
    stopPreview();byId('team_clipUrl').value=p.clip?.url || '';byId('team_clipStart').value=p.clip?.start ?? '';
    byId('team_visible').checked = p.visible !== false;
    badgeDraft = (p.badges || []).map(b => ({...b})); badgeEditor();
    byId('team_socials').value = (p.socials || []).map(s => s.label + ' | ' + s.url).join('\n');
    byId('teamDelete').hidden = !p.id; byId('teamMessage').textContent = ''; byId('team_name').focus();
  }
  function socials() {
    return byId('team_socials').value.split('\n').filter(s=>s.trim()).map(line=>{
      const parts=line.split('|'); let label=parts.length>1?parts.shift().trim():''; const url=parts.join('|').trim();
      if(!label) { try { const host=new URL(url).hostname.replace(/^www\./,''); label=host==='youtu.be'||host==='youtube.com'?'YouTube':host==='tiktok.com'?'TikTok':host==='instagram.com'?'Instagram':host==='discord.gg'||host==='discord.com'?'Discord':host==='x.com'||host==='twitter.com'?'X':host; } catch { label='Website'; } }
      return {label,url};
    });
  }
  async function save(event) {
    event.preventDefault(); const message = byId('teamMessage'), button = byId('teamSave'); button.disabled = true;
    try {
      if (badgeDraft.some(b=>!b.label.trim())) throw Error('Give each badge a name, or remove the empty badge.');
      const p = { visible: byId('team_visible').checked, badges: badgeDraft.map(b=>({...b})), socials: socials() };
      for (const key of ['name','role','bio','photo','details','banner']) p[key] = byId('team_'+key).value.trim();
      p.placement=byId('team_placement').value;p.cardSize=byId('team_cardSize').value;p.featured=byId('team_featured').checked;p.glowColor=byId('team_glowColor').value;
      p.clip=byId('team_clipUrl').value.trim()?{url:byId('team_clipUrl').value.trim(),start:byId('team_clipStart').value}:null;
      if (new Blob([JSON.stringify(p)]).size > 190000) throw Error('These images are too large together. Use smaller badge images or HTTPS image links.');
      const r = await fetch('/api/admin/staff-profiles/'+encodeURIComponent(editing), {method:'PUT',headers:headers(),body:JSON.stringify(p)});
      const j = await r.json(); if (!r.ok) throw Error(j.error || 'Could not save.');
      config.staffProfiles = j.profiles; render(); editor(); stopPreview();byId('teamEditForm').hidden = true; message.textContent = 'Saved. Everyone viewing the site will see this profile after reloading.';
    } catch(e) { message.textContent = e.message; } finally { button.disabled = false; }
  }
  async function remove() {
    if (!confirm('Remove this staff profile from the site?')) return;
    try { const r = await fetch('/api/admin/staff-profiles/'+encodeURIComponent(editing),{method:'DELETE',headers:headers()}); const j = await r.json(); if(!r.ok) throw Error(j.error); config.staffProfiles = j.profiles; render(); editor(); byId('teamEditForm').hidden = true; }
    catch(e) { byId('teamMessage').textContent = e.message || 'Could not remove profile.'; }
  }
  async function imageData(file, size, crop) {
      if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 10000000) throw Error('Choose a PNG, JPEG or WebP smaller than 10 MB.');
      const bitmap = await createImageBitmap(file); const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
      const ctx=canvas.getContext('2d');
      if(crop) { const side=Math.min(bitmap.width,bitmap.height); ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,size,size); }
      else { const ratio=Math.min(size/bitmap.width,size/bitmap.height); const w=bitmap.width*ratio,h=bitmap.height*ratio; ctx.drawImage(bitmap,(size-w)/2,(size-h)/2,w,h); }
      bitmap.close(); return canvas.toDataURL('image/webp',.78);
  }
  async function upload(event) {
    const file = event.target.files[0]; if (!file) return;
    try {
      byId('team_photo').value = await imageData(file,240,true);
    } catch(e) { byId('teamMessage').textContent = e.message; } finally { event.target.value = ''; }
  }
  function bannerPreview() {
    const img=byId('teamBannerPreview'),value=byId('team_banner').value.trim();img.hidden=!value;if(value)img.src=value;else img.removeAttribute('src');
  }
  function clearBanner(){byId('team_banner').value='';bannerPreview();}
  async function uploadBanner(event){
    const file=event.target.files[0];if(!file)return;
    try{
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10000000)throw Error('Choose a PNG, JPEG or WebP smaller than 10 MB.');
      const bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas');canvas.width=960;canvas.height=320;
      const ratio=Math.max(960/bitmap.width,320/bitmap.height),w=bitmap.width*ratio,h=bitmap.height*ratio;
      canvas.getContext('2d').drawImage(bitmap,(960-w)/2,(320-h)/2,w,h);bitmap.close();
      let data='';for(const quality of [.8,.65,.5,.35]){data=canvas.toDataURL('image/webp',quality);if(data.length<=70000)break;}
      if(data.length>70000)throw Error('This banner is too detailed. Choose a simpler or smaller image.');
      byId('team_banner').value=data;bannerPreview();
    }catch(e){byId('teamMessage').textContent=e.message;}finally{event.target.value='';}
  }
  let previewPlayer=null,previewVideo=null,previewVersion=0,youtubeReady;
  function stopPreview(){previewVersion++;try{previewPlayer?.destroy();}catch{}previewPlayer=null;previewVideo?.pause();previewVideo=null;byId('teamClipPreview')?.replaceChildren();if(byId('teamUseTime'))byId('teamUseTime').disabled=true;}
  function loadYouTube(){
    if(window.YT?.Player)return Promise.resolve();
    if(!youtubeReady)youtubeReady=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{youtubeReady=null;reject(Error('YouTube did not load. Try again or enter the start time manually.'));},15000);
      const prior=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);if(prior)prior();resolve();};
      const script=node('script');script.src='https://www.youtube.com/iframe_api';script.onerror=()=>{clearTimeout(timer);youtubeReady=null;reject(Error('Could not load YouTube. Enter the start time manually or try again.'));};document.head.append(script);
    });return youtubeReady;
  }
  async function previewClip(){
    stopPreview();const version=previewVersion,box=byId('teamClipPreview'),message=byId('teamMessage');message.textContent='';
    try{
      const u=new URL(byId('team_clipUrl').value.trim());if(u.protocol!=='https:')throw Error('Paste a complete HTTPS video link first.');
      const host=u.hostname.replace(/^www\./,'');const stamp=u.searchParams.get('t')||u.searchParams.get('start')||'0';const fromLink=/^\d+$/.test(stamp)?Number(stamp):[...stamp.matchAll(/(\d+)(h|m|s)/g)].reduce((sum,m)=>sum+Number(m[1])*({h:3600,m:60,s:1}[m[2]]),0);const start=Math.max(0,byId('team_clipStart').value===''?fromLink:Number(byId('team_clipStart').value)||0);
      if(['youtube.com','m.youtube.com','youtu.be'].includes(host)){
        const id=host==='youtu.be'?u.pathname.split('/')[1]:u.searchParams.get('v') || u.pathname.split('/')[2];if(!/^[\w-]{11}$/.test(id||''))throw Error('Paste a YouTube video or Shorts link.');
        message.textContent='Loading video preview…';await loadYouTube();if(version!==previewVersion)return;
        const frame=node('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+id+'?enablejsapi=1&rel=0&start='+start+'&origin='+encodeURIComponent(location.origin);frame.title='Clip timestamp preview';frame.referrerPolicy='strict-origin-when-cross-origin';frame.allow='encrypted-media; fullscreen';frame.allowFullscreen=true;box.append(frame);
        previewPlayer=new YT.Player(frame,{events:{onReady:()=>{if(version===previewVersion){byId('teamUseTime').disabled=false;message.textContent='Scrub through the video, then choose Use current time.';}},onError:()=>{message.textContent='YouTube cannot play this video here. Try another link or enter a start time manually.';}}});
      }else{
        const video=node('video');video.src=u.href;video.controls=true;video.playsInline=true;video.preload='metadata';previewVideo=video;box.append(video);
        video.onloadedmetadata=()=>{video.currentTime=Math.min(start,Number.isFinite(video.duration)?video.duration:start);byId('teamUseTime').disabled=false;};video.onerror=()=>{message.textContent='This video could not be loaded. Check the link or try an MP4/WebM upload.';};
      }
    }catch(e){if(version===previewVersion)message.textContent=e.message;}
  }
  function useCurrentTime(){const value=previewPlayer?.getCurrentTime?.() ?? previewVideo?.currentTime;if(!Number.isFinite(value))return;byId('team_clipStart').value=Math.floor(value);byId('teamMessage').textContent='Start time set to '+Math.floor(value)+' seconds. Save the profile to keep it.';previewPlayer?.pauseVideo?.();previewVideo?.pause();}
  async function uploadClip(event){
    const file=event.target.files[0];if(!file)return;const save=byId('teamSave'),message=byId('teamMessage');save.disabled=true;event.target.disabled=true;
    try{if(!['video/mp4','video/webm'].includes(file.type)||file.size>60000000)throw Error('Choose an MP4 or WebM video smaller than 60 MB.');message.textContent='Uploading clip… keep this page open.';
      const r=await fetch('/api/admin/upload-video',{method:'POST',headers:{...headers(),'Content-Type':file.type},body:file});const j=await r.json();if(!r.ok)throw Error(j.error || 'Upload failed.');stopPreview();byId('team_clipStart').value='';byId('team_clipUrl').value=j.rawUrl || j.url;message.textContent='Clip uploaded. Save this profile to attach it. It may take a minute to become playable.';
    }catch(e){message.textContent=e.message;}finally{save.disabled=false;event.target.disabled=false;event.target.value='';}
  }
  return { render, editor, editProfile, save, remove, upload, addBadge, bannerPreview, clearBanner, uploadBanner, uploadClip, previewClip, stopPreview, useCurrentTime };
})();
