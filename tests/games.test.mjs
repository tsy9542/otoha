import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {handleAPI} from '../worker/api.mjs';

const src=readFileSync(new URL('../public/games.js',import.meta.url),'utf8');
const ctx=vm.createContext({window:{},document:{addEventListener(){}}});
vm.runInContext(src.replace('window.OtohaGames={','window.OtohaGames={replay,maxRounds,restore,setSongs:ids=>tracks=ids.map(id=>({id})), '),ctx);
const {replay,maxRounds,restore,setSongs}=ctx.window.OtohaGames;
const draw=n=>Array.from({length:n},(_,i)=>(i*17+3)%37);

test('single elimination gives one win per game, including byes and non-power-of-two draws',()=>{
  for(let n=2;n<=32;n++){
    const ids=draw(n),votes=[],game={ids,votes,mode:'cup'};
    const alive=new Set(ids);
    for(let i=0;i<n-1;i++){
      const {pair,log,limit}=replay(game);
      assert.equal(limit,n-1);
      assert.equal(log.length,i);
      assert.ok(pair[0]!==pair[1]&&pair.every(id=>alive.has(id)));
      const choice=pair[0]>pair[1]?0:1;
      alive.delete(pair[1-choice]);votes.push(choice);
    }
    const {ranks,used,log}=replay(game);
    assert.equal(used,n-1);assert.equal(ranks[0][0],Math.max(...ids));
    assert.equal(ranks[1][0],log.at(-1).pair.find(t=>!alive.has(t)));
    assert.deepEqual(new Set(ranks.flat()),new Set(ids));
    assert.equal(ranks.flat().length,n);
    votes.pop();
    const final=replay(game);
    assert.equal(final.label,'決賽');assert.deepEqual(final.pair,log.at(-1).pair);
  }
});
test('full rankings preserve strict order, ties and a decreasing upper bound',()=>{
  assert.equal(maxRounds(8),17);
  for(const size of [1,3,99]){
    for(let n=2;n<=32;n++){
      const ids=draw(n),votes=[],game={ids,votes,mode:'sort'};
      const value=id=>Math.floor(id/size);
      let upper=maxRounds(n);
      for(;;){
        const {pair,limit,ranks,used}=replay(game);
        if(ranks){
          assert.equal(used,votes.length);
          assert.deepEqual([...ranks.flat()].map(value),ids.map(value).sort((a,b)=>b-a));
          assert.equal(ranks.length,new Set(ids.map(value)).size);
          assert.equal(new Set(ranks.flat()).size,n);
          break;
        }
        assert.ok(limit<=upper&&limit>votes.length);
        upper=limit;
        const diff=value(pair[0])-value(pair[1]);
        votes.push(diff===0?2:diff>0?0:1);
      }
    }
  }
});
test('legacy progress replays identically, corrupted or impossible draws are rejected',()=>{
  const ids=['a','b','c','d'];setSongs(ids);
  assert.equal(restore({ids,votes:[0]}).mode,'sort');
  assert.deepEqual([...replay(restore({ids,votes:[0]})).pair],['c','d']);
  const cup={mode:'cup',ids,votes:[0,0,1]};
  assert.equal(restore(cup),null);
  assert.equal(replay(restore(cup,true)).ranks[0][0],'c');
  for(const bad of [{ids:['a','a']},{ids:['unknown','a']},{ids:['a']},{votes:[2]},{votes:[3]},{votes:[0,0,1,0]},{mode:'other'}]){
    assert.equal(restore({...cup,...bad}),null);
    assert.equal(restore({...cup,...bad},true),null);
  }
});
test('the two retired endpoints cannot read, write or access storage',async()=>{
  const env={get GAME_BOARDS(){throw Error('unexpected storage access')}};
  for(const [name,method] of [['board','GET'],['play','POST']]){
    const req=new Request('https://otoha.example/api/games/'+name,{method});
    assert.equal((await handleAPI(req,env)).status,404);
  }
});
