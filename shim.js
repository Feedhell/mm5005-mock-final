// Shared leaderboard backend: emulates the small db/user API the page expects, using Supabase.
// Reads: public table "scores". Writes: RPC save_runs, which only lets a browser change its own row
// (checked with a secret kept in this browser), or the admin (checked with the admin password).
(function(){
  var C=window.LB_CONFIG||{}; if(!C.url||!C.key) return;
  var api=C.url.replace(/\/$/,'')+'/rest/v1', H={apikey:C.key,'Content-Type':'application/json'};
  if(!/^sb_/.test(C.key)) H.Authorization='Bearer '+C.key;
  var BOARD='mock-final';
  function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(_){}return null}
  function rnd(){return crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2)}
  // fresh id + secret for this site version (older test ids had no secret)
  var UID=ls('mm5005-uid2')||(function(){var v=rnd();ls('mm5005-uid2',v);return v})();
  var SECRET=ls('mm5005-secret')||(function(){var v=rnd()+rnd();ls('mm5005-secret',v);return v})();
  var ADMIN=ls('mm5005-admin'); window.LB_ADMIN=!!ADMIN;
  async function rpc(fn,args){var r=await fetch(api+'/rpc/'+fn,{method:'POST',headers:H,body:JSON.stringify(args)});if(!r.ok)throw new Error(fn+' '+r.status+' '+await r.text());var t=await r.text();return t?JSON.parse(t):null}
  function snap(id,data){return{id:id,exists:!!data,data:function(){return data}}}
  async function list(){var r=await fetch(api+'/scores?board=eq.'+BOARD+'&select=uid,data',{headers:H,cache:'no-store'});
    if(!r.ok)throw new Error('read '+r.status);return (await r.json()).map(function(x){return snap(x.uid,x.data)})}
  var db={collection:function(){return{
    doc:function(id){return{
      get:async function(){var r=await fetch(api+'/scores?board=eq.'+BOARD+'&uid=eq.'+encodeURIComponent(id)+'&select=data',{headers:H,cache:'no-store'});
        if(!r.ok)throw new Error('get '+r.status);var a=await r.json();return snap(id,a.length?a[0].data:null)},
      set:async function(data){await rpc('save_runs',{p_board:BOARD,p_uid:id,p_secret:(id===UID?SECRET:(ADMIN||'')),p_data:data});setTimeout(tick,300)}
    }},
    onSnapshot:function(cb,eb){subs.push([cb,eb]);tick();if(!timer)timer=setInterval(tick,15000);return function(){}}
  }}};
  var subs=[],timer=null;
  async function tick(){try{var d=await list();subs.forEach(function(s){s[0]({docs:d})})}catch(e){subs.forEach(function(s){s[1]&&s[1](e)})}}
  window.claude=window.claude||{};
  window.claude.use=async function(n){if(n==='db')return db;if(n==='user')return{id:async function(){return UID}};return null};

  // Admin login: open the site with #admin at the end of the link.
  function adminUI(){
    var bar=document.createElement('div');bar.id='adminBar';
    if(ADMIN){bar.innerHTML='<b>Admin mode</b>: you can rename or remove any score on the leaderboard. <button id="admOut">Log out</button>';
      document.body.prepend(bar);bar.querySelector('#admOut').onclick=function(){ls('mm5005-admin',null);location.hash='';location.reload()};return}
    if(location.hash!=='#admin')return;
    bar.innerHTML='<b>Admin login</b> <input id="admPw" type="password" placeholder="Admin password" autocomplete="current-password"> <button id="admGo">Log in</button> <span id="admMsg"></span>';
    document.body.prepend(bar);
    bar.querySelector('#admGo').onclick=async function(){var p=bar.querySelector('#admPw').value,m=bar.querySelector('#admMsg');m.textContent='Checking…';
      try{if(await rpc('is_admin',{p_pw:p})){ls('mm5005-admin',p);location.hash='';location.reload()}else m.textContent='Wrong password.'}catch(e){m.textContent='Could not check: '+e.message}};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',adminUI);else adminUI();
})();
