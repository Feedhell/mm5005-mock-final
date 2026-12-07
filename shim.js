// Shared leaderboard backend: emulates the small db/user API the page expects, using Supabase REST.
(function(){
  var C=window.LB_CONFIG||{}; if(!C.url||!C.key) return;
  var base=C.url.replace(/\/$/,'')+'/rest/v1/scores', H={apikey:C.key,'Content-Type':'application/json'};
  if(!/^sb_/.test(C.key)) H.Authorization='Bearer '+C.key;
  var BOARD='mock-final';
  function uid(){var k='mm5005-uid',v=null;try{v=localStorage.getItem(k)}catch(_){}
    if(!v){v=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2));try{localStorage.setItem(k,v)}catch(_){}}return v}
  function snap(id,data){return{id:id,exists:!!data,data:function(){return data}}}
  async function list(){var r=await fetch(base+'?board=eq.'+BOARD+'&select=uid,data',{headers:H,cache:'no-store'});
    if(!r.ok)throw new Error('read '+r.status);return (await r.json()).map(function(x){return snap(x.uid,x.data)})}
  var db={collection:function(){return{
    doc:function(id){return{
      get:async function(){var r=await fetch(base+'?board=eq.'+BOARD+'&uid=eq.'+encodeURIComponent(id)+'&select=data',{headers:H,cache:'no-store'});
        if(!r.ok)throw new Error('get '+r.status);var a=await r.json();return snap(id,a.length?a[0].data:null)},
      set:async function(data){var r=await fetch(base+'?on_conflict=board,uid',{method:'POST',headers:Object.assign({Prefer:'resolution=merge-duplicates,return=minimal'},H),
        body:JSON.stringify({board:BOARD,uid:id,data:data,updated_at:new Date().toISOString()})});if(!r.ok)throw new Error('set '+r.status);setTimeout(tick,300)}
    }},
    onSnapshot:function(cb,eb){subs.push([cb,eb]);tick();if(!timer)timer=setInterval(tick,15000);return function(){}}
  }}};
  var subs=[],timer=null;
  async function tick(){try{var d=await list();subs.forEach(function(s){s[0]({docs:d})})}catch(e){subs.forEach(function(s){s[1]&&s[1](e)})}}
  window.claude=window.claude||{};
  window.claude.use=async function(n){if(n==='db')return db;if(n==='user')return{id:async function(){return uid()}};return null};
})();
