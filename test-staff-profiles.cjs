const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { clean, url } = require('./staff-profiles');
assert.equal(clean({name:'Alex',cardSize:'large'}).cardSize,'large');assert.equal(clean({name:'Alex',cardSize:'invalid'}).cardSize,'standard');
assert.equal(clean({name:'Alex',banner:'https://example.com/banner.png'}).banner,'https://example.com/banner.png');assert.throws(()=>clean({name:'Alex',banner:'javascript:alert(1)'}));
assert.equal(clean({name:'Alex',placement:'center'}).placement,'center');assert.equal(clean({name:'Alex',placement:'invalid'}).placement,'team');
assert.equal(clean({name:'Alex',clip:{url:'https://youtu.be/RpjntELmgQc?t=22'}}).clip.start,22);assert.equal(clean({name:'Alex',clip:{url:'https://youtube.com/shorts/RpjntELmgQc'}}).clip.youtubeId,'RpjntELmgQc');assert.equal(clean({name:'Alex',clip:{url:'https://example.com/clip.mp4'}}).clip.kind,'video');assert.throws(()=>clean({name:'Alex',clip:{url:'javascript:alert(1)'}}));
assert.equal(clean({name:'Alex',clip:{url:'https://youtu.be/RpjntELmgQc',start:37.9}}).clip.start,37);assert.throws(()=>clean({name:'Alex',clip:{url:'https://example.com/video.mp4',start:-1}}));
assert.equal(url('javascript:alert(1)'), '');
assert.equal(url('https://user:password@example.com'), '');
assert.throws(() => clean({name:'A',socials:[{url:'javascript:alert(1)'}]}));
assert.throws(() => clean({name:'A',photo:'data:image/svg+xml;base64,abcd'}));
assert.throws(() => clean({name:''}));
assert.equal(clean({name:'Alex',badges:[{label:'Moderator'}]}).badges[0].label,'Moderator');
assert.deepEqual(clean({name:'Alex',badges:[{icon:'crown',color:'#ff00aa',shine:true}]}).badges[0],{label:'',image:'',icon:'crown',color:'#ff00aa',shine:true});
assert.equal(clean({name:'Alex',badges:[{label:'Owner',icon:'royal-crown',color:'#ffd23f',shine:true}]}).badges[0].icon,'royal-crown');
assert.equal(clean({name:'Alex',badges:[{label:'Wiggle Guide',icon:'compass',color:'#58d6a4'}]}).badges[0].icon,'compass');
assert.equal(clean({name:'Alex',badges:[{icon:'crown',color:'not-a-color'}]}).badges[0].color,undefined);
assert.equal(clean({name:'Alex',badges:[{icon:'bogus',label:'Moderator'}]}).badges[0].icon,undefined);
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'wiggles-team-'));
const file = path.join(dir,'test.json');
const port = 32987;
const child = spawn(process.execPath,['server.js'],{cwd:__dirname,env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,PORT:String(port),HOST:'127.0.0.1',DATA_FILE:file,EDIT_CODE:'team-test-code'},stdio:'pipe'});
const base = `http://127.0.0.1:${port}`;
async function call(route,method='GET',body,authorized=true) {
 return fetch(base+route,{method,headers:{'Content-Type':'application/json',...(authorized?{'x-edit-code':'team-test-code'}:{})},...(body?{body:JSON.stringify(body)}:{})});
}
(async()=>{
 try {
  for(let i=0;i<80;i++){try{if((await call('/api/config')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
  assert.equal((await call('/api/admin/staff-profiles/new','PUT',{name:'Alex'},false)).status,401);
  assert.equal((await call('/api/admin/staff-profiles/new','PUT',{name:'Alex',socials:[{url:'javascript:alert(1)'}]})).status,400);
  const response=await call('/api/admin/staff-profiles/new','PUT',{name:'Alex',role:'Moderator',badges:[{label:'Active staff'}],socials:[{label:'YouTube',url:'https://youtube.com/@example'}]});
  assert.equal(response.status,200);const {profiles}=await response.json();const id=profiles[0].id;
  const second=await (await call('/api/admin/staff-profiles/new','PUT',{name:'Riley',placement:'center',featured:true,glowColor:'#ff7700',details:'A longer profile.'})).json();const secondId=second.profiles[1].id;
  assert.equal((await call('/api/admin/staff-profiles/'+id,'PUT',{name:'Alex',placement:'center'})).status,409,'occupied podium slots cannot overwrite another profile');
  assert.equal(second.profiles[1].glowColor,'#ff7700');assert.equal(second.profiles[1].details,'A longer profile.');
  assert.equal((await call('/api/admin/staff-profile-order','POST',{ids:[secondId,id]},false)).status,401);
  assert.equal((await call('/api/admin/staff-profile-order','POST',{ids:[id,id]})).status,409);
  const reordered=await (await call('/api/admin/staff-profile-order','POST',{ids:[secondId,id]})).json();assert.equal(reordered.profiles[0].id,secondId);
  await call('/api/admin/staff-profiles/'+secondId,'DELETE');
  const publicConfig=await (await call('/api/config')).json();assert.equal(publicConfig.staffProfiles[0].name,'Alex');assert.equal(publicConfig.editCode,undefined);
  const full=await (await call('/api/admin/config')).json();delete full.staffProfiles;
  assert.equal((await call('/api/admin/config','POST',full)).status,200);
  assert.equal((await (await call('/api/config')).json()).staffProfiles.length,1,'general saves must preserve profiles');
  assert.equal((await call('/api/admin/staff-profiles/'+id,'PUT',{name:'Alex edited',visible:false})).status,200);
  assert.equal((await call('/api/admin/staff-profiles/'+id,'DELETE',undefined,false)).status,401);
  assert.equal(JSON.parse(fs.readFileSync(file)).config.staffProfiles[0].name,'Alex edited');
  assert.equal((await call('/api/admin/staff-profiles/'+id,'DELETE')).status,200);
  assert.equal((await (await call('/api/config')).json()).staffProfiles.length,0);
  console.log('Staff profile checks passed: validation, authorization, CRUD, persistence, public read, stale general-save preservation.');
 } finally {child.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
