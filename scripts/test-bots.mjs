import assert from 'node:assert/strict';
const base=process.argv[2]||'http://localhost:5173';
async function req(body){const r=await fetch(`${base}/api/game`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,...await r.json()};}
const a=await req({action:'create',name:'Teste IA'});assert.equal(a.status,200);
const auth={code:a.code,token:a.token};
try {
 const guest=await req({action:'join',code:a.code,name:'Convidado'});
 assert.equal((await req({action:'addBot',code:a.code,token:guest.token})).status,400);
 await req({action:'leave',code:a.code,token:guest.token});
 let g;
 for(let i=0;i<7;i++){const r=await req({...auth,action:'addBot'});assert.equal(r.status,200);g=r.game;}
 assert.equal(g.players.filter(p=>p.bot).length,7);
 assert.equal((await req({...auth,action:'addBot'})).status,400);
 assert.equal((await req({action:'join',code:a.code,name:'Sem vaga'})).status,400);
 g=(await req({...auth,action:'start'})).game;
 assert.equal(g.phase,'play');
 await new Promise(r=>setTimeout(r,1600));
 g=(await req({...auth,action:'flip',round:g.round})).game;
 const before=g.round;
 for(let i=0;i<55;i++){
  await new Promise(r=>setTimeout(r,100));
  const responses=await Promise.all([req({...auth,action:'poll'}),req({...auth,action:'poll'})]);
  assert.ok(responses.every(r=>r.status===200));g=responses.at(-1).game;
  assert.ok(!('botPlan' in g));
  assert.equal(g.pile.length+g.players.reduce((n,p)=>n+p.count,0),64);
  if(g.round>before||g.slaps.length>0)break;
 }
 assert.ok(g.round>before||g.slaps.length>0,'IA deve agir durante as consultas');
 g=(await req({...auth,action:'pause'})).game;
 const paused=JSON.stringify(g);
 await new Promise(r=>setTimeout(r,500));
 assert.equal(JSON.stringify((await req({...auth,action:'poll'})).game),paused);
 assert.equal((await req({...auth,action:'resume'})).status,200);
 console.log('API: sete IAs, permissões, limite, consultas concorrentes, cartas e pausa OK.');
} finally {await req({...auth,action:'leave'});}
