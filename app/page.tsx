'use client';
import {useEffect,useRef,useState,type KeyboardEvent} from 'react';
import {Sun,Moon,Monitor,ChevronDown,Check,Copy,Hand,HelpCircle,LogOut,Plus,Users,Volume2,VolumeX,X,Zap,Accessibility,Pause,Play} from 'lucide-react';
import {CardMark} from '../components/card-mark';
import {GameAudio} from '../lib/sounds';
import {AccessibleDialog} from '../components/accessible-dialog';
const emoji:Record<string,string>={Taco:'🌮',Gato:'🐱',Cabra:'🐐',Queijo:'🧀',Pizza:'🍕',Gorila:'🦍',Marmota:'🦫',Narval:'🐳'};
const colors:Record<string,string>={Taco:'#ffcb42',Gato:'#b9a3ff',Cabra:'#8ed2b7',Queijo:'#ffad53',Pizza:'#ff8fa0',Gorila:'#b9a3ff',Marmota:'#ffad53',Narval:'#8ecce8'};
const specials=['Gorila','Marmota','Narval'];
type Session={code:string;token:string;id:string};
type Game={revision:number;reactionSeconds?:number;pausedAt?:number|null;pausedBy?:string|null;code:string;host:string;phase:string;players:{id:string;name:string;bot?:boolean;count:number}[];turn:number;word:number;spoken:string;top:string|null;pile:string[];round:number;message:string;slaps:string[];gestures:Record<string,string>;readyAt:number;deadline:number;winner:string|null};
type ApiResult={game:Game;error?:string;id:string;token?:string;code:string};
function Art({kind}:{kind:string}){return <div className="card-art" aria-hidden="true"><span>{emoji[kind]}</span><i className="spark s1">✦</i><i className="spark s2">✦</i><i className="spark s3">•</i></div>}
function PlayingCard({kind,small=false}:{kind:string;small?:boolean}){return <div role="img" aria-label={`Carta: ${kind}`} className={'playing-card '+(small?'small':'')} style={{background:colors[kind]}}><span className="corner">{kind}</span><Art kind={kind}/><strong>{kind.toUpperCase()}!</strong><span className="corner bottom">{kind}</span></div>}
function summary(g:Game,id:string){
 if(g.phase==='lobby')return `${g.players.length} jogadores na sala. ${g.message}`;
 if(g.phase==='over')return g.message;
 const me=g.players.find(p=>p.id===id);
 const card=g.top?`Carta: ${g.top}. Palavra: ${g.spoken}.`:'Sem carta na mesa.';
 const turn=g.phase==='play'?`Vez de ${g.players[g.turn]?.name}.`:'';
 const pause=g.pausedAt?`Partida pausada por ${g.players.find(p=>p.id===g.pausedBy)?.name??'um jogador'}.`:'';
 return `${pause} ${card} ${g.message} ${turn} ${g.pile.length} cartas na pilha. Você tem ${me?.count??0} cartas.`;
}
export default function Page(){
 const [theme,setTheme]=useState('system');
 const [showPlayers,setShowPlayers]=useState(false);
 useEffect(()=>{
  const sync=(value:string|null)=>setTheme(value==='dark'||value==='light'?value:'system');
  try{sync(localStorage.getItem('taco-theme'))}catch{}
  const onStorage=(e:StorageEvent)=>{if(e.key==='taco-theme'||e.key===null)sync(e.newValue)};
  window.addEventListener('storage',onStorage);
  return()=>window.removeEventListener('storage',onStorage);
 },[]);
 const [ready,setReady]=useState(false),[name,setName]=useState(''),[code,setCode]=useState('');
 useEffect(()=>{
  if(!ready)return;
  const media=window.matchMedia('(prefers-color-scheme: dark)');
  const apply=()=>{document.documentElement.dataset.theme=theme==='system'?(media.matches?'dark':'light'):theme};
  apply();
  if(theme==='system'){
   media.addEventListener('change',apply);
   return()=>media.removeEventListener('change',apply);
  }
 },[theme,ready]);
 const [session,setSession]=useState<Session|null>(null),[game,setGame]=useState<Game|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[nameError,setNameError]=useState(''),[codeError,setCodeError]=useState('');
 const [mediaMode,setMediaMode]=useState(false);
 const [audioMessage,setAudioMessage]=useState('');
 const [rules,setRules]=useState(false),[preferences,setPreferences]=useState(false),[sound,setSound]=useState(true),[shortcuts,setShortcuts]=useState(false);
 const [announcements,setAnnouncements]=useState(true),[status,setStatus]=useState(''),[copied,setCopied]=useState(false),[online,setOnline]=useState(true),[now,setNow]=useState(0);
 const sessionRef=useRef<Session|null>(null),gameRef=useRef<Game|null>(null),busyRef=useRef(false),audioRef=useRef<GameAudio|null>(null);
 const headingRef=useRef<HTMLHeadingElement|null>(null),boardRef=useRef<HTMLDivElement|null>(null),screenRef=useRef('');
 useEffect(()=>{
  const q=new URLSearchParams(location.search).get('sala');if(q)setCode(q.toUpperCase());
  try{const s=JSON.parse(sessionStorage.getItem('taco-session')??'null');if(s){sessionRef.current=s;setSession(s)}setName(localStorage.getItem('taco-name')??'');setShortcuts(localStorage.getItem('taco-shortcuts')==='on');setAnnouncements(localStorage.getItem('taco-announcements')!=='off')}catch{}
  setReady(true);setNow(Date.now());
 },[]);
 useEffect(()=>{
  const audio=new GameAudio(setAudioMessage);audioRef.current=audio;
  let media=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
  try{const mode=localStorage.getItem('taco-media');if(mode!==null)media=mode==='on'}catch{}
  audio.selectMedia(media);setMediaMode(media);
  let enabled=true;try{enabled=localStorage.getItem('taco-sound')!=='off'}catch{}
  setSound(enabled);audio.setEnabled(enabled);
  const unlock=()=>audio.unlock();
  const resume=()=>audio.resumeIfNeeded();
  const events=['pointerup','touchend','click','keydown'] as const;
  for(const event of events)window.addEventListener(event,unlock,{capture:true,passive:true});
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('pageshow',resume);
  window.addEventListener('focus',resume);
  return()=>{
   for(const event of events)window.removeEventListener(event,unlock,true);
   document.removeEventListener('visibilitychange',resume);
   window.removeEventListener('pageshow',resume);
   window.removeEventListener('focus',resume);
   audio.close();audioRef.current=null;
  };
 },[]);
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),200);return()=>clearInterval(t)},[]);
 const screen=!session?'home':!game?'loading':game.phase==='lobby'?'lobby':game.phase==='over'?'over':'playing';
 useEffect(()=>{if(ready&&screen!=='loading'){if(screenRef.current&&screenRef.current!==`${session?.code??''}:${screen}`)headingRef.current?.focus();screenRef.current=`${session?.code??''}:${screen}`}},[screen,ready,session?.code]);
 function savePreference(key:string,value:boolean){try{localStorage.setItem(key,value?'on':'off')}catch{}}
 function toggleSound(){const enabled=!sound;setSound(enabled);savePreference('taco-sound',enabled);const audio=audioRef.current;audio?.setEnabled(enabled);if(enabled){audio?.unlock();audio?.play('enable')}}
 function accept(g:Game){
  const previous=gameRef.current;
  if(previous?.code===g.code&&g.revision<previous.revision)return;
  if(previous?.code===g.code&&g.revision>previous.revision){
   if(g.phase==='over'&&previous.phase!=='over')audioRef.current?.play('win');
   else if(g.phase==='play'&&['lobby','over'].includes(previous.phase))audioRef.current?.play('start');
   else if(g.round!==previous.round&&g.phase==='play'&&g.pile.length===0&&previous.pile.length>0){audioRef.current?.play('slap');audioRef.current?.play('penalty')}
   else if(g.round!==previous.round&&g.pile.length>previous.pile.length)audioRef.current?.play('flip');
   else if(g.slaps.length>previous.slaps.length)audioRef.current?.play('slap');
  }
  if(!previous||g.round!==previous.round||g.phase!==previous.phase||g.message!==previous.message||g.pausedAt!==previous.pausedAt||g.players.length!==previous.players.length)setStatus(summary(g,sessionRef.current?.id??''));
  gameRef.current=g;setGame(g);
 }
 function clearSession(){sessionRef.current=null;gameRef.current=null;setSession(null);setGame(null);try{sessionStorage.removeItem('taco-session')}catch{}history.replaceState({},'','/')}
 async function call(action:string,value?:string){
  if(busyRef.current)return;
  if(['create','join'].includes(action)){
   setNameError('');setCodeError('');
   if(!name.trim()){setNameError('Informe seu nome ou apelido.');document.getElementById('name')?.focus();return}
   if(action==='join'&&!/^[A-F0-9]{6}$/.test(code)){setCodeError('Digite os 6 caracteres do convite: números de 0 a 9 e letras de A a F.');document.getElementById('code')?.focus();return}
  }
  busyRef.current=true;setBusy(true);setError('');
  try{
   const r=await fetch('/api/game',{method:'POST',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json'},body:JSON.stringify({action,name,code:sessionRef.current?.code??code,token:sessionRef.current?.token,round:gameRef.current?.round,value})});
   const data=await r.json() as ApiResult;
   if(!r.ok)throw Error(data.error);
   if(action==='leave'){clearSession();setStatus('Você saiu da sala.');return}
   if(data.token){const s={id:data.id,token:data.token,code:data.code};sessionRef.current=s;setSession(s);try{sessionStorage.setItem('taco-session',JSON.stringify(s));localStorage.setItem('taco-name',name)}catch{}history.replaceState({},'',`?sala=${s.code}`)}
   accept(data.game);setOnline(true);
   if(action==='gesture'){audioRef.current?.play('gesture');setStatus(`Gesto selecionado: ${value}.`)}
  }catch(e){setError(e instanceof Error&&e.name!=='TimeoutError'?e.message:'A conexão demorou a responder. Confira a mesa antes de tentar novamente.')}finally{busyRef.current=false;setBusy(false)}
 }
 useEffect(()=>{
  if(!session)return;let stopped=false,timer:ReturnType<typeof setTimeout>;const controller=new AbortController();
  const poll=async()=>{
   if(!busyRef.current){try{
    const r=await fetch('/api/game',{method:'POST',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]),headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'poll',...session})});
    const d=await r.json() as ApiResult;if(stopped)return;
    if(!r.ok){setError(d.error??'Falha de conexão.');if([401,404].includes(r.status)){clearSession();return}throw Error(d.error)}
    accept(d.game);setOnline(true);
   }catch{if(!stopped)setOnline(false)}}
   if(!stopped)timer=setTimeout(poll,gameRef.current?.phase==='lobby'?1000:300);
  };void poll();return()=>{stopped=true;controller.abort();clearTimeout(timer)};
 },[session]);
 async function copy(){try{await navigator.clipboard.writeText(`${location.origin}/?sala=${session?.code}`);setCopied(true);setStatus('Convite copiado. Envie o link para seus amigos.')}catch{setError('Não foi possível copiar. Selecione o código da sala e envie para seus amigos.')}}
 const me=game?.players.find(p=>p.id===session?.id),host=game?.host===session?.id,myTurn=game?.players[game.turn]?.id===session?.id;
 const special=!!game?.top&&specials.includes(game.top),slapped=game?.slaps.includes(session?.id??''),paused=!!game?.pausedAt;
 const flipBlocked=busy||!online||paused||game?.phase!=='play'||!myTurn||now<(game?.readyAt??0);
 const slapBlocked=busy||!online||paused||!!slapped||!game?.pile.length;
 const gestureBlocked=busy||!online||paused||!!slapped||!special||game?.phase!=='reaction';
 function boardKey(e:KeyboardEvent<HTMLDivElement>){
  if(!shortcuts||e.target!==e.currentTarget||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
  if(e.code==='Space'){e.preventDefault();if(!slapBlocked)void call('slap')}
  if(e.code==='Enter'){e.preventDefault();if(!flipBlocked)void call('flip')}
  if(['Digit1','Digit2','Digit3'].includes(e.code)){e.preventDefault();if(!gestureBlocked)void call('gesture',specials[Number(e.code.slice(-1))-1])}
 }
 useEffect(()=>{if(screen!=='playing')setShowPlayers(false);else if(matchMedia('(max-width:760px), (max-height:500px) and (max-width:940px)').matches)boardRef.current?.closest('.table-wrap')?.scrollIntoView({block:'start'})},[screen]);
 const timeLabel=(game?.reactionSeconds??12)===0?'Sem limite':`${game?.reactionSeconds??12} segundos`;
 return <>
 <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
 <header className="topbar"><a className="brand" href="/" aria-label="Taco Gato Cabra Queijo Pizza, início"><span className="brand-icon" aria-hidden="true"><CardMark/></span><span className="brand-name">Taco Gato Cabra<span className="brand-sub">Queijo Pizza</span></span></a><nav className="header-right" aria-label="Ajuda e preferências"><span className="edition">O JOGO DA TURMA</span>
 <label className="theme-picker">
  <span>Tema</span>
  {theme==='system'?<Monitor aria-hidden="true" size={18}/>:theme==='dark'?<Moon aria-hidden="true" size={18}/>:<Sun aria-hidden="true" size={18}/>}
  <select disabled={!ready} value={theme} onChange={e=>{setTheme(e.target.value);try{localStorage.setItem('taco-theme',e.target.value)}catch{}}}>
   <option value="system">Seguir o sistema</option><option value="light">Claro</option><option value="dark">Escuro</option>
  </select>
 </label><button type="button" className="icon-btn" disabled={!ready} aria-label="Efeitos sonoros" aria-pressed={sound} title={sound?'Desativar efeitos sonoros':'Ativar efeitos sonoros'} onClick={toggleSound}>{sound?<Volume2 size={20} aria-hidden="true"/>:<VolumeX size={20} aria-hidden="true"/>}</button><button type="button" className="help-btn sound-settings" disabled={!ready} onClick={()=>setPreferences(true)}><Accessibility size={19} aria-hidden="true"/> <span>Som e acessibilidade</span></button><button type="button" className="help-btn" disabled={!ready} onClick={()=>setRules(true)}><HelpCircle size={18} aria-hidden="true"/> <span>Como jogar</span></button></nav></header>
 <main id="conteudo" tabIndex={-1}>
 <div className="sr-only" role="status" aria-live={announcements?'polite':'off'} aria-atomic="true">{status}</div>
 {!session?<>
 <section className="hero"><div className="hero-copy"><div className="eyebrow"><span aria-hidden="true"/> ONLINE, JUNTOS, SEM COMPLICAÇÃO</div><h1 id="screen-title" ref={headingRef} tabIndex={-1}>Cinco palavras.<br/>Uma mesa.<br/><em>Zero calma.</em><span className="doodle" aria-hidden="true"><CardMark/></span></h1><p>O reflexo é seu. A confusão é de todos.<br/>Chame a turma e descubra quem bate primeiro!</p><div className="facts"><span><Users size={18} aria-hidden="true"/> 2–8 jogadores</span><span><Zap size={18} aria-hidden="true"/> Reflexos à prova</span><span>Sem cadastro</span></div></div><div className="hero-art" aria-hidden="true"><div className="orbit"/><div className="float-label">BATEU? LEVOU!</div><div className="art-card a1"><PlayingCard kind="Taco"/></div><div className="art-card a2"><PlayingCard kind="Gato"/></div><div className="art-card a3"><PlayingCard kind="Pizza"/></div><div className="hand-sticker"><Hand size={42}/></div><span className="art-star">✦</span><span className="art-star second">✧</span></div></section>
 <section className="join-panel" aria-labelledby="join-title"><div className="join-intro"><span className="mini-label">A MESA ESTÁ ABERTA</span><h2 id="join-title">Bora jogar?</h2><p>Jogue com amigos ou contra uma ou mais IAs.</p></div><div className="join-fields"><label htmlFor="name">Como a turma te chama?</label><input id="name" disabled={!ready} autoComplete="nickname" aria-required="true" aria-invalid={!!nameError} aria-describedby="name-hint name-error" placeholder="Seu nome ou apelido" maxLength={24} value={name} onChange={e=>{setName(e.target.value);setNameError('')}}/><small id="name-hint">Obrigatório para criar ou entrar em uma sala.</small><span id="name-error" className="field-error" role="alert">{nameError}</span><button type="button" className="primary" disabled={!ready||busy} onClick={()=>call('create')}><Plus size={20} aria-hidden="true"/>{busy?'Aguarde…':'Criar uma sala'}</button></div><div className="divider" aria-hidden="true"><span>OU</span></div><form className="join-fields" onSubmit={e=>{e.preventDefault();void call('join')}} noValidate><label htmlFor="code">Já tem um convite?</label><input id="code" autoCapitalize="characters" spellCheck={false} autoComplete="off" maxLength={6} aria-required="true" aria-invalid={!!codeError} aria-describedby="code-hint code-error" placeholder="Código da sala" value={code} onChange={e=>{setCode(e.target.value.toUpperCase().replace(/\s/g,''));setCodeError('')}}/><small id="code-hint">6 caracteres. Exemplo: A1B2C3.</small><span id="code-error" className="field-error" role="alert">{codeError}</span><button type="submit" className="secondary" disabled={!ready||busy}>{busy?'Aguarde…':'Entrar na sala'} <Users size={18} aria-hidden="true"/></button></form></section>
 <section className="how-strip" aria-label="Resumo de como jogar"><div className="strip-title">É rápido de aprender.<br/><strong>Difícil é manter a calma.</strong></div><div><span className="step" aria-hidden="true">1</span><p>Vire a carta.<small>Uma pessoa por vez.</small></p></div><div><span className="step" aria-hidden="true">2</span><p>A palavra combinou?<small>Lembre a sequência.</small></p></div><div><span className="step" aria-hidden="true">3</span><p>Bata na mesa!<small>O último leva a pilha.</small></p></div></section>
 </>:!game?<section className="loading" role="status">Conectando à sua mesa…</section>:<section className="room" aria-labelledby="screen-title">
 <div className="room-heading"><div><span className="mini-label">{game.phase==='lobby'?'REÚNA SUA TURMA':'REFLEXOS EM JOGO'}</span><h1 id="screen-title" ref={headingRef} tabIndex={-1}>{game.phase==='lobby'?'Tem lugar na mesa.':game.phase==='over'?'Temos um vencedor!':'Olho na carta!'}</h1></div><div className="room-actions"><div className="room-code"><span>Sala <strong>{game.code}</strong></span><button type="button" className="icon-btn" onClick={copy} aria-label={`Copiar convite da sala ${game.code}`}>{copied?<Check size={18} aria-hidden="true"/>:<Copy size={18} aria-hidden="true"/>}</button></div><button type="button" className="icon-btn" aria-label="Sair da sala" onClick={()=>{if(game.phase==='lobby'||game.phase==='over'||confirm('Sair encerra a partida atual para todos. Deseja sair?'))void call('leave')}}><LogOut size={20} aria-hidden="true"/></button></div></div>
 {copied&&<p className="copy-feedback">Convite copiado. Envie o link para seus amigos.</p>}
 {!online&&<p role="status" className="connection">Reconectando… Aguarde antes de jogar.</p>}
 <div className={screen==='playing'?'game-layout in-match':'game-layout'}>
 {screen==='playing'&&<button className="players-toggle" type="button" aria-expanded={showPlayers} aria-controls="roster" onClick={()=>setShowPlayers(v=>!v)}><Users size={18} aria-hidden="true"/>{game.players.length} jogadores · Você: {me?.count} cartas<ChevronDown size={18} aria-hidden="true"/></button>}
 <aside id="roster" className={showPlayers?'players expanded':'players'} aria-labelledby="players-title"><div className="players-title"><h2 id="players-title">Na mesa</h2><span>{game.players.length}/8</span></div><ul className="player-list">{game.players.map((p,i)=><li className={'player '+(game.phase==='play'&&game.turn===i?'active':'')} key={p.id}><div className={'avatar color-'+i} aria-hidden="true">{p.name.slice(0,1).toUpperCase()}</div><div className="player-name"><strong>{p.name}{p.bot&&<span className="bot-label">Computador</span>}{p.id===session.id?' (você)':''}</strong><small>{game.phase==='lobby'?(p.id===game.host?'Anfitrião':'Pronto para jogar'):`${p.count} cartas${game.slaps.includes(p.id)?' · Bateu!':''}`}</small>{game.phase==='play'&&game.turn===i&&<span className="turn-label">{p.id===session.id?'Sua vez de jogar':'Vez deste jogador'}</span>}</div>{host&&p.id!==session.id?<button type="button" className="remove" aria-label={`Remover ${p.name}`} onClick={()=>{if(confirm(`Remover ${p.name}? A partida será reiniciada.`))void call('remove',p.id)}}><X size={18} aria-hidden="true"/></button>:p.id===game.host?<span className="host-badge" role="img" aria-label="Anfitrião">♛</span>:null}</li>)}</ul>{game.phase==='lobby'&&game.players.length<8&&<button type="button" className="invite" onClick={copy}><Plus size={20} aria-hidden="true"/>{copied?'Link copiado!':'Convidar amigos'}</button>}{host&&['lobby','over'].includes(game.phase)&&<div className="bot-controls"><button type="button" className="invite" aria-disabled={busy||game.players.length>=8} onClick={()=>{if(!busy&&game.players.length<8)void call('addBot')}}><Plus size={20} aria-hidden="true"/>Adicionar IA</button><p>Adicione até 7 IAs. Todas jogam do mesmo jeito, com tempos de reação variados. Humanos e IAs compartilham as 8 vagas.</p></div>}<p className="room-note">Sala por convite · Sem cadastro<br/>O link é a chave para entrar.</p></aside>
 <div className="table-wrap">
 {['lobby','over'].includes(game.phase)&&<div className="room-settings"><label htmlFor={host?"reaction-time":undefined}>Tempo para reagir</label>{host?<select id="reaction-time" value={game.reactionSeconds??12} aria-disabled={busy} aria-describedby="time-help" onChange={e=>{if(!busy)void call('configure',e.target.value)}}><option value="12">12 segundos</option><option value="30">30 segundos</option><option value="60">60 segundos</option><option value="120">120 segundos</option><option value="0">Sem limite</option></select>:<p id="reaction-time">{timeLabel} · Definido pelo anfitrião.</p>}<p id="time-help">Combine o tempo com a turma antes de começar. Sem limite evita a penalidade por tempo, mas a regra do último tapa continua.</p></div>}
 {game.phase==='lobby'?<div className="lobby-table"><div className="mini-fan" aria-hidden="true">{['Taco','Gato','Queijo'].map(w=><PlayingCard small kind={w} key={w}/>)}</div><h2>{game.players.length<2?'A diversão vem em turma.':'Todo mundo pronto?'}</h2><p>{game.players.length<2?'Convide amigos ou adicione uma IA para jogar agora.':host?'Quando a turma chegar, é só começar.':'O anfitrião vai iniciar a partida.'}</p>{host&&<button type="button" className="primary start" disabled={busy||game.players.length<2} onClick={()=>call('start')}>Começar partida <Zap size={19} aria-hidden="true"/></button>}<span className="lobby-note">2 a 8 jogadores, incluindo IA · Celular ou computador</span></div>:game.phase==='over'?<div className="lobby-table"><div className="trophy" aria-hidden="true">🏆</div><span className="mini-label">PRIMEIRO TAPA, ZERO CARTAS</span><h2>{game.players.find(p=>p.id===game.winner)?.name} venceu!</h2><p>Uma revanche resolve tudo. Ou quase.</p>{host?<button type="button" className="primary start" onClick={()=>call('start')} disabled={busy}>Jogar novamente</button>:<p>Aguarde o anfitrião iniciar a revanche.</p>}</div>:<>
 <div className="match-toolbar"><span>Tempo de reação: {timeLabel}</span><button type="button" className="secondary" aria-disabled={busy||!online} onClick={()=>{if(!busy&&online)void call(paused?'resume':'pause')}}>{paused?<Play size={18} aria-hidden="true"/>:<Pause size={18} aria-hidden="true"/>}{paused?'Retomar partida':'Pausar partida'}</button></div>
 {paused&&<p className="pause-notice">Partida pausada por {game.players.find(p=>p.id===game.pausedBy)?.name}. O tempo e as jogadas estão suspensos para todos.</p>}
 <div className="play-table" ref={boardRef} role="region" aria-label="Mesa de jogo" aria-describedby="keyboard-help" tabIndex={0} onKeyDown={boardKey}>
 <div className="spoken"><span>PALAVRA DA VEZ</span><strong>{game.spoken||'Prepare-se!'}</strong></div><div className="center-card">{game.top?<PlayingCard kind={game.top}/>:<div className="card-back" role="img" aria-label="Nenhuma carta revelada"><span aria-hidden="true"><CardMark/><br/>Taco Gato<br/>Cabra Queijo<br/>Pizza</span></div>}<span className="pile-count">{game.pile.length} na pilha</span></div>
 <p className="game-message">{game.message}</p>
 <fieldset className="gesture-group"><legend>Gestos das cartas especiais</legend><div className="gestures">{specials.map((s,i)=><button type="button" key={s} aria-disabled={gestureBlocked} aria-pressed={game.gestures[session.id]===s} className={game.gestures[session.id]===s?'selected':''} onClick={()=>{if(!gestureBlocked)void call('gesture',s)}}><span aria-hidden="true">{emoji[s]}</span> {s} {game.gestures[session.id]===s&&<Check size={16} aria-hidden="true"/>}{shortcuts&&<kbd aria-hidden="true">{i+1}</kbd>}</button>)}</div><p className="gesture-help">{special&&game.phase==='reaction'?'Selecione o gesto correspondente à carta antes de bater.':'Os gestos ficam disponíveis quando aparece uma carta especial.'}</p></fieldset>
 <div className="play-controls"><button type="button" className="secondary" aria-disabled={flipBlocked} onClick={()=>{if(!flipBlocked)void call('flip')}}>{myTurn?(me?.count?'Virar carta':'Dizer palavra'):`Vez de ${game.players[game.turn]?.name}`}</button><button type="button" className="slap" aria-disabled={slapBlocked} onClick={()=>{if(!slapBlocked)void call('slap')}}><Hand size={24} aria-hidden="true"/>{slapped?'Bateu!':'BATER!'}</button></div>
 <div className="table-hint">{game.phase==='reaction'?<><span role="timer" aria-live="off">{game.deadline>0?`Tempo restante: ${Math.max(0,Math.ceil((game.deadline-(game.pausedAt??now))/1000))} segundos.`:'Sem limite de tempo.'}</span> {game.slaps.length}/{game.players.length} tapas.</>:'Só bata quando a carta combinar com a palavra ou for especial.'}</div>
 <p id="keyboard-help" className="keyboard-help">{shortcuts?'Com o foco na mesa: Enter vira a carta; Espaço bate; 1, 2 e 3 selecionam os gestos. Nos botões, Enter e Espaço ativam o botão focado.':'Use Tab para navegar e Enter ou Espaço para ativar o botão focado. Atalhos rápidos podem ser ativados em Acessibilidade.'}</p>
 {shortcuts&&<button type="button" className="focus-board" onClick={()=>boardRef.current?.focus()}>Focar mesa para usar atalhos</button>}
 </div></>}
 </div></div></section>}
 <div className={'error-toast '+(!error?'empty':'')} role="alert" aria-atomic="true">{error&&<><span>{error}</span><button type="button" aria-label="Fechar aviso" onClick={()=>setError('')}><X size={20} aria-hidden="true"/></button></>}</div>
 </main>
 <footer><span>FEITO PARA JUNTAR A TURMA. <span aria-hidden="true"><CardMark/></span></span><span>Adaptação digital independente · <a href="https://www.linkedin.com/in/anaferreira015/">Feito por Ana Ferreira</a></span></footer>
 <AccessibleDialog open={rules} onClose={()=>setRules(false)} title="Como jogar" id="rules"><ol><li><strong>Uma carta por vez.</strong> Na sua vez, vire uma carta. A palavra segue a sequência Taco, Gato, Cabra, Queijo, Pizza.</li><li><strong>Combinou? Bata!</strong> Quando carta e palavra forem iguais, todos batem. O último pega a pilha. Tapa fora de hora também leva tudo.</li><li><strong>Especiais mudam tudo.</strong> Gorila, Marmota e Narval exigem selecionar o gesto correspondente antes do tapa. Escolheu errado? Corrija antes de bater.</li><li><strong>Zere e bata primeiro.</strong> Mesmo sem cartas, continue dizendo a palavra na sua vez. Vença sendo o primeiro a bater corretamente sem cartas na mão.</li></ol><div className="rules-note"><strong>Nesta versão online</strong><p>Use Tab para navegar; Enter ou Espaço ativam o botão focado. Todos os comandos também funcionam por toque. Atalhos opcionais ficam em Acessibilidade e só atuam com o foco na mesa.</p><p>O anfitrião escolhe o tempo de reação antes de começar: de 12 a 120 segundos ou sem limite. Qualquer jogador pode pausar e retomar para todos. Ao esgotar o tempo, a primeira pessoa pendente na lista recebe a pilha.</p><p>A ordem dos tapas segue a chegada ao servidor e a conexão influencia o resultado. Sair ou remover alguém reinicia a mesa. Salas expiram após 24 horas sem ações.</p></div><button type="button" className="primary" onClick={()=>setRules(false)}>Entendi. Bora jogar!</button></AccessibleDialog>
 <AccessibleDialog open={preferences} onClose={()=>setPreferences(false)} title="Acessibilidade" id="preferences"><p>Estas preferências valem para este navegador.</p><label className="preference"><input type="checkbox" checked={sound} onChange={toggleSound}/><span>Efeitos sonoros<small>Os sons também têm informações visuais equivalentes.</small></span></label>
 <label className="preference"><input type="checkbox" checked={mediaMode} onChange={e=>{
  const media=e.target.checked;setMediaMode(media);savePreference('taco-media',media);
  const audio=audioRef.current;audio?.selectMedia(media);
  if(sound){audio?.unlock();audio?.play('enable')}
 }}/><span>Modo de compatibilidade de áudio<small>Usa o reprodutor de mídia do navegador. Se não ouvir o teste, alterne esta opção e tente novamente.</small></span></label>
 <p role="status">{audioMessage}</p>
 <button className="secondary" type="button" disabled={!sound} onClick={()=>audioRef.current?.test()}>Testar som</button>
 <label className="preference"><input type="checkbox" checked={announcements} onChange={e=>{setAnnouncements(e.target.checked);savePreference('taco-announcements',e.target.checked)}}/><span>Anunciar atualizações ao leitor de tela<small>Inclui carta, palavra, vez, quantidade de cartas e resultado. Não anuncia a contagem a cada segundo.</small></span></label><label className="preference"><input type="checkbox" checked={shortcuts} onChange={e=>{setShortcuts(e.target.checked);savePreference('taco-shortcuts',e.target.checked)}}/><span>Atalhos rápidos na mesa<small>Enter para virar, Espaço para bater, 1 para Gorila, 2 para Marmota e 3 para Narval. Só funcionam quando a própria mesa está focada.</small></span></label><div className="rules-note"><strong>Mais tempo e pausas</strong><p>Peça ao anfitrião para escolher até 120 segundos ou “Sem limite” antes da partida. Durante o jogo, qualquer pessoa pode usar “Pausar partida” e “Retomar partida”. A competição pelo último tapa continua sendo parte do jogo.</p><p>Você pode ampliar a página pelo navegador. O jogo respeita a preferência do sistema para reduzir movimentos.</p></div><button type="button" className="primary" onClick={()=>setPreferences(false)}>Concluir</button></AccessibleDialog>
 </>;
}
