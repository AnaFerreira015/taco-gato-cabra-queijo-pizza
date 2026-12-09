import assert from 'node:assert/strict';
const url=process.argv[2]??'http://127.0.0.1:4173';
async function req(b){const r=await fetch(`${url}/api/game`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});return {status:r.status,...await r.json()}}
const a=await req({action:'create',name:'QA A'});assert.equal(a.status,200);
const b=await req({action:'join',name:'QA B',code:a.code});assert.equal(b.status,200);assert.notEqual(a.token,b.token);
assert.equal((await req({action:'poll',code:a.code,token:'invalid'})).status,401);
assert.equal((await req({action:'start',...{code:a.code,token:b.token}})).status,400);
let s=await req({action:'start',code:a.code,token:a.token});assert.equal(s.game.phase,'play');assert.equal(s.game.players[0].count,32);
await new Promise(r=>setTimeout(r,1550));
const flips=await Promise.all([1,2].map(()=>req({action:'flip',code:a.code,token:a.token,round:s.game.round})));
assert.equal(flips.filter(x=>x.status===200).length,1);s=await req({action:'poll',code:a.code,token:a.token});assert.equal(s.game.pile.length,1);assert.equal(s.game.players[0].count,31);
if(s.game.phase==='reaction'&&['Gorila','Marmota','Narval'].includes(s.game.top)){for(const token of [a.token,b.token])await req({action:'gesture',code:a.code,token,value:s.game.top,round:s.game.round})}
const taps=await Promise.all([a.token,b.token].map(token=>req({action:'slap',code:a.code,token,round:s.game.round})));
s=await req({action:'poll',code:a.code,token:a.token});assert.equal(s.game.phase,'play');assert.equal(s.game.pile.length,0);assert.equal(s.game.players.reduce((n,p)=>n+p.count,0),64);
const reconnect=await req({action:'poll',code:a.code,token:b.token});assert.deepEqual(reconnect.game.players,s.game.players);
await req({action:'leave',code:a.code,token:a.token});const after=await req({action:'poll',code:a.code,token:b.token});assert.equal(after.game.host,b.id);assert.equal(after.game.phase,'lobby');await req({action:'leave',code:a.code,token:b.token});
console.log('PASS: sala, entrada, autorização, dois turnos concorrentes, tapas concorrentes, conservação das cartas, reconexão e troca de anfitrião.');
