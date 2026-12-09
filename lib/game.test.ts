import assert from 'node:assert/strict';
import {test} from 'node:test';
import {act,deck,expire,fresh,visible} from './game.ts';
function setup(){const g=fresh('ABCDEF',{id:'a',token:'secret-a',name:'Ana',cards:[]});g.players.push({id:'b',token:'secret-b',name:'Bia',cards:[]});act(g,'a','start',undefined,g.round,0);return g}
test('baralho de 64 cartas e distribuição equilibrada',()=>{assert.equal(deck().length,64);const g=setup();assert.equal(g.players[0].cards.length,32);assert.equal(g.players[1].cards.length,32)});
test('resposta pública não entrega tokens ou baralhos',()=>{const s=JSON.stringify(visible(setup(),'a'));assert.ok(!s.includes('secret'));assert.ok(!s.includes('"cards"'))});
test('turno e rodadas antigas são rejeitados',()=>{const g=setup();assert.throws(()=>act(g,'b','flip',undefined,g.round,2000));assert.throws(()=>act(g,'a','flip',undefined,0,2000))});
test('último tapa recolhe a pilha e reinicia com Taco',()=>{const g=setup();g.players[0].cards=['Taco','Pizza'];g.players[1].cards=['Gato'];act(g,'a','flip',undefined,g.round,2000);assert.equal(g.phase,'reaction');act(g,'a','slap',undefined,g.round,2200);act(g,'b','slap',undefined,g.round,2300);assert.equal(g.players[1].cards.length,2);assert.equal(g.turn,1);assert.equal(g.word,0);assert.equal(g.phase,'play')});
test('tapa incorreto penaliza o jogador',()=>{const g=setup();g.players[0].cards=['Pizza'];act(g,'a','flip',undefined,g.round,2000);act(g,'b','slap',undefined,g.round,2300);assert.equal(g.players[1].cards.length,33);assert.equal(g.pile.length,0)});
test('carta especial exige gesto e permite corrigir',()=>{const g=setup();g.players[0].cards=['Gorila','Taco'];act(g,'a','flip',undefined,g.round,2000);act(g,'a','gesture','Narval',g.round,2100);act(g,'a','gesture','Gorila',g.round,2200);act(g,'a','slap',undefined,g.round,2300);assert.deepEqual(g.slaps,['a']);act(g,'b','slap',undefined,g.round,2400);assert.equal(g.phase,'play');assert.match(g.message,/gesto/)});
test('vitória requer mão vazia e primeiro tapa',()=>{const g=setup();g.players[0].cards=['Taco'];act(g,'a','flip',undefined,g.round,2000);assert.equal(g.phase,'reaction');act(g,'a','slap',undefined,g.round,2200);assert.equal(g.winner,'a');assert.equal(g.phase,'over')});
test('timeout não bloqueia a sala',()=>{const g=setup();g.players[0].cards=['Taco','Gato'];act(g,'a','flip',undefined,g.round,2000);assert.equal(expire(g,13000),false);assert.equal(expire(g,14000),true);assert.equal(g.phase,'play')});
test('saída transfere anfitrião e reinicia a sala',()=>{const g=setup();act(g,'a','leave',undefined,g.round,2000);assert.equal(g.host,'b');assert.equal(g.phase,'lobby');assert.equal(g.players.length,1)});

test('tempo pode ser ampliado em dez vezes ou desligado antes da partida',()=>{
 const g=fresh('ABCDEF',{id:'a',token:'x',name:'Ana',cards:[]});g.players.push({id:'b',token:'y',name:'Bia',cards:[]});
 assert.throws(()=>act(g,'b','configure','120',g.round,0));
 assert.throws(()=>act(g,'a','configure','-1',g.round,0));
 act(g,'a','configure','120',g.round,0);act(g,'a','start',undefined,g.round,0);g.players[0].cards=['Taco','Gato'];
 act(g,'a','flip',undefined,g.round,2000);assert.equal(g.deadline,122000);assert.equal(expire(g,14000),false);
 assert.throws(()=>act(g,'a','configure','0',g.round,3000));
});
test('sem limite não penaliza por tempo e mantém a regra do último tapa',()=>{
 const g=setup();g.reactionSeconds=0;g.players[0].cards=['Taco','Gato'];act(g,'a','flip',undefined,g.round,2000);
 assert.equal(g.deadline,0);assert.equal(expire(g,999999999),false);
 act(g,'a','slap',undefined,g.round,5000);act(g,'b','slap',undefined,g.round,6000);assert.equal(g.phase,'play');assert.match(g.message,/Último tapa/);
});
test('qualquer jogador pausa; pausa congela prazo e bloqueia jogadas',()=>{
 const g=setup();g.players[0].cards=['Taco','Gato'];act(g,'a','flip',undefined,g.round,2000);
 act(g,'b','pause',undefined,g.round,3000);assert.equal(g.pausedBy,'b');
 assert.equal(expire(g,20000),false);assert.throws(()=>act(g,'a','slap',undefined,g.round,4000));assert.throws(()=>act(g,'a','pause',undefined,g.round,4000));
 act(g,'a','resume',undefined,g.round,23000);assert.equal(g.deadline,34000);assert.equal(g.pausedAt,null);assert.equal(expire(g,33000),false);assert.equal(expire(g,34000),true);
});
test('salas antigas sem preferências continuam com 12 segundos',()=>{
 const g=setup();delete g.reactionSeconds;delete g.pausedAt;g.players[0].cards=['Taco','Gato'];act(g,'a','flip',undefined,g.round,2000);assert.equal(g.deadline,14000);
});
