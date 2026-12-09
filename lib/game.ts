export const WORDS = ['Taco','Gato','Cabra','Queijo','Pizza'];
export const SPECIAL = ['Gorila','Marmota','Narval'];
export type Player = {id:string; token:string; name:string; cards:string[];bot?:boolean};
export type Game = {botPlan?:{round:number;actions:{id:string;at:number}[]};reactionSeconds?:number;pausedAt?:number|null;pausedBy?:string|null;code:string; players:Player[]; host:string; phase:'lobby'|'play'|'reaction'|'over'; turn:number; word:number; pile:string[]; spoken:string; top:string|null; round:number; slaps:string[]; gestures:Record<string,string>; deadline:number; readyAt:number; message:string; winner:string|null};
export function fresh(code:string,p:Player):Game{return {reactionSeconds:12,pausedAt:null,pausedBy:null,code,players:[p],host:p.id,phase:'lobby',turn:0,word:0,pile:[],spoken:'',top:null,round:0,slaps:[],gestures:{},deadline:0,readyAt:0,message:'Convide a turma para a mesa.',winner:null}}
export function deck(){const d=[...WORDS.flatMap(w=>Array(11).fill(w)),...SPECIAL.flatMap(w=>Array(3).fill(w))] as string[];for(let i=d.length-1;i>0;i--){const v=new Uint32Array(1);crypto.getRandomValues(v);const j=v[0]%(i+1);[d[i],d[j]]=[d[j],d[i]]}return d}
function take(g:Game,id:string,reason:string,now:number){const p=g.players.find(p=>p.id===id)!;const n=g.pile.length;p.cards.push(...g.pile);g.pile=[];g.top=null;g.turn=g.players.indexOf(p);g.word=0;g.phase='play';g.slaps=[];g.gestures={};g.round++;g.readyAt=now+1800;g.message=`${p.name} pegou ${n} carta${n===1?'':'s'}. ${reason}`}
export function expire(g:Game,now:number){if(!g.pausedAt&&g.phase==='reaction'&&g.deadline>0&&now>=g.deadline){const missing=g.players.filter(p=>!g.slaps.includes(p.id));take(g,missing[0]?.id??g.slaps.at(-1)!,'Tempo de reação esgotado.',now);return true}return false}
export function act(g:Game,id:string,a:string,value:string|undefined,round:number,now:number){const p=g.players.find(p=>p.id===id);if(!p)throw Error('Você não está nesta sala.');
 if(a==='leave'||a==='remove'){const target=a==='leave'?id:value;if(a==='remove'&&id!==g.host)throw Error('Só quem criou a sala pode remover jogadores.');if(!g.players.some(p=>p.id===target))throw Error('Jogador não encontrado.');g.players=g.players.filter(p=>p.id!==target);if(g.host===target)g.host=g.players.find(p=>!p.bot)?.id??'';if(!g.players.some(p=>!p.bot))g.players=[];delete g.botPlan;g.phase='lobby';g.pausedAt=null;g.pausedBy=null;g.players.forEach(p=>p.cards=[]);g.pile=[];g.top=null;g.winner=null;g.message='A mesa mudou. Preparem uma nova partida.';g.round++;return}
 if(a==='addBot'){
  if(id!==g.host)throw Error('Só o anfitrião pode adicionar IA.');
  if(!['lobby','over'].includes(g.phase))throw Error('Adicione IA antes de iniciar a partida.');
  if(g.players.length>=8)throw Error('Esta sala está cheia.');
  let n=1;while(g.players.some(p=>p.name===`IA ${n}`))n++;
  g.players.push({id:crypto.randomUUID(),token:crypto.randomUUID(),name:`IA ${n}`,cards:[],bot:true});
  g.message=`IA ${n} entrou na sala.`;return;
 }
 if(a==='configure'){
  if(id!==g.host)throw Error('Só o anfitrião pode ajustar o tempo.');
  if(!['lobby','over'].includes(g.phase))throw Error('Ajuste o tempo antes de iniciar a partida.');
  if(!['0','12','30','60','120'].includes(value??''))throw Error('Escolha um tempo válido.');
  g.reactionSeconds=Number(value);g.message=g.reactionSeconds?`Tempo de reação: ${g.reactionSeconds} segundos.`:'Tempo de reação sem limite.';return;
 }
 if(a==='pause'){
  if(!['play','reaction'].includes(g.phase))throw Error('A partida não está em andamento.');
  if(g.pausedAt)throw Error('A partida já está pausada.');
  g.pausedAt=now;g.pausedBy=id;return;
 }
 if(a==='resume'){
  if(!g.pausedAt)throw Error('A partida já está em andamento.');
  const elapsed=now-g.pausedAt;if(g.deadline>0)g.deadline+=elapsed;g.readyAt+=elapsed;g.botPlan?.actions.forEach(a=>a.at+=elapsed);
  g.pausedAt=null;g.pausedBy=null;return;
 }
 if(a==='start'){if(id!==g.host)throw Error('Só o anfitrião pode iniciar.');if(!['lobby','over'].includes(g.phase))throw Error('A partida já começou.');if(g.players.length<2)throw Error('Convide alguém ou adicione uma IA.');let d=deck();const each=Math.floor(d.length/g.players.length);g.players.forEach(p=>p.cards=d.splice(0,each));Object.assign(g,{phase:'play',pausedAt:null,pausedBy:null,turn:0,word:0,pile:[],spoken:'',top:null,slaps:[],gestures:{},winner:null,readyAt:now+1500,message:'Valendo! Vire uma carta na sua vez.',round:g.round+1});return}
 if(g.pausedAt)throw Error('A partida está pausada. Retome para jogar.');
 if(round!==g.round)throw Error('A mesa mudou. Tente novamente.');
 if(a==='flip'){if(g.phase!=='play'||g.players[g.turn].id!==id||now<g.readyAt)throw Error('Aguarde sua vez.');g.spoken=WORDS[g.word];g.word=(g.word+1)%5;const card=p.cards.shift();if(card){g.pile.push(card);g.top=card}g.round++;g.slaps=[];g.gestures={};g.turn=(g.turn+1)%g.players.length;g.readyAt=now+1200;g.message=`${p.name} disse ${g.spoken}!`;if(g.top&&(g.top===g.spoken||SPECIAL.includes(g.top))){g.phase='reaction';g.deadline=(g.reactionSeconds??12)===0?0:now+(g.reactionSeconds??12)*1000;}return}
 if(a==='gesture'){if(g.phase!=='reaction'||!g.top||!SPECIAL.includes(g.top))throw Error('Não há gesto nesta rodada.');g.gestures[id]=value??'';return}
 if(a==='slap'){if(!['play','reaction'].includes(g.phase)||!g.pile.length)throw Error('Ainda não há cartas na mesa.');if(g.slaps.includes(id))return;if(g.phase==='play'){take(g,id,'Tapa fora de hora!',now);return}if(SPECIAL.includes(g.top!)&&g.gestures[id]!==g.top){take(g,id,'Faltou o gesto correto!',now);return}g.slaps.push(id);if(g.slaps.length===1&&p.cards.length===0){g.phase='over';g.winner=id;g.message=`${p.name} venceu! Sem cartas e com o primeiro tapa.`;return}g.message=`${p.name} bateu! ${g.slaps.length}/${g.players.length}`;if(g.slaps.length===g.players.length)take(g,id,'Último tapa da rodada.',now);return}
 throw Error('Ação inválida.');}
export function visible(g:Game,id:string){const {botPlan,...publicGame}=g;return {...publicGame,players:g.players.map(({token,cards,...p})=>({...p,count:cards.length})),gestures:{[id]:g.gestures[id]??''}}}

// Os prazos são persistidos junto com a rodada, evitando jogadas duplicadas
// quando várias pessoas consultam a sala ao mesmo tempo.
export function tickBots(g:Game,now:number,random:()=>number=Math.random):boolean {
 if(g.pausedAt||!['play','reaction'].includes(g.phase))return false;
 let changed=false;
 if(!g.botPlan||g.botPlan.round!==g.round){
  const bots=g.phase==='reaction'?g.players.filter(p=>p.bot&&!g.slaps.includes(p.id)):g.players.filter((p,i)=>p.bot&&i===g.turn);
  g.botPlan={round:g.round,actions:bots.map(p=>({id:p.id,at:g.phase==='reaction'?now+1300+Math.floor(random()*1900):Math.max(now,g.readyAt)+600+Math.floor(random()*900)})).sort((a,b)=>a.at-b.at)};
  changed=bots.length>0;
 }
 const plan=g.botPlan;
 for(const next of [...plan.actions]){
  if(next.at>now||g.round!==plan.round||g.phase==='over')break;
  if(g.phase==='reaction'&&g.deadline>0&&next.at>=g.deadline)break;
  plan.actions=plan.actions.filter(a=>a!==next);
  if(g.phase==='reaction'){
   if(g.top&&SPECIAL.includes(g.top))act(g,next.id,'gesture',g.top,g.round,now);
   act(g,next.id,'slap',undefined,g.round,now);
  }else act(g,next.id,'flip',undefined,g.round,now);
  changed=true;
 }
 // Agenda a nova rodada no instante em que a carta fica disponível aos clientes.
 if(g.round!==plan.round)tickBots(g,now,random);
 return changed;
}
