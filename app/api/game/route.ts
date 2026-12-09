import {env} from 'cloudflare:workers';
import {act,expire,tickBots,fresh,visible,type Game} from '../../../lib/game';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
function db(){if(!env.DB)throw Error('Banco de dados indisponível.');return env.DB;}
export async function POST(req:Request){try{
 if(req.headers.get('origin')&&req.headers.get('origin')!==new URL(req.url).origin)return json({error:'Origem inválida.'},403);
 const text=await req.text();if(text.length>2048)return json({error:'Pedido muito grande.'},413);const b=JSON.parse(text);const action=b.action;
 if(action==='create'){
 const name=String(b.name??'').trim().slice(0,24);if(!name)return json({error:'Digite seu nome.'},400);
 const p={id:crypto.randomUUID(),token:crypto.randomUUID(),name,cards:[]};
 for(let t=0;t<5;t++){const code=crypto.randomUUID().replaceAll('-','').slice(0,6).toUpperCase();const g=fresh(code,p);const r=await db().prepare('INSERT OR IGNORE INTO rooms (code,state,revision,updated) VALUES (?,?,0,?)').bind(code,JSON.stringify(g),Date.now()).run();if(r.meta.changes)return json({game:{...visible(g,p.id),revision:0},id:p.id,token:p.token,code});}throw Error('Tente criar a sala novamente.');}
 const code=String(b.code??'').toUpperCase();if(!/^[A-F0-9]{6}$/.test(code))return json({error:'Use o código de 6 caracteres da sala.'},400);
 for(let tries=0;tries<12;tries++){
 const row=await db().prepare('SELECT state,revision,updated FROM rooms WHERE code=?').bind(code).first<{state:string;revision:number;updated:number}>();if(!row||Date.now()-row.updated>86400000)return json({error:'Sala não encontrada ou expirada.'},404);
 const g=JSON.parse(row.state) as Game;let p=g.players.find(p=>!p.bot&&p.token===b.token);let changed=false;
 if(action==='join'){
 if(!p){if(g.phase!=='lobby')throw Error('A partida já começou. Aguarde uma nova sala.');if(g.players.length>=8)throw Error('Esta sala está cheia.');const name=String(b.name??'').trim().slice(0,24);if(!name)throw Error('Digite seu nome.');p={id:crypto.randomUUID(),token:crypto.randomUUID(),name,cards:[]};g.players.push(p);changed=true;}
 }else{if(!p)return json({error:'Seu acesso à sala terminou.'},401);const now=Date.now();if(action!=='poll'){changed=expire(g,now);act(g,p.id,action,b.value,b.round,now);changed=true;}changed=tickBots(g,now)||changed;changed=expire(g,now)||changed;}
 if(changed){const r=await db().prepare('UPDATE rooms SET state=?, revision=revision+1,updated=? WHERE code=? AND revision=?').bind(JSON.stringify(g),Date.now(),code,row.revision).run();if(!r.meta.changes)continue;}
 return json({game:{...visible(g,p!.id),revision:row.revision+(changed?1:0)},...(action==='join'?{id:p!.id,token:p!.token,code}:{})});
 }return json({error:'Mesa ocupada. Tente novamente.'},409);
 }catch(e){return json({error:e instanceof Error?e.message:'Não foi possível concluir a ação.'},400)}}
