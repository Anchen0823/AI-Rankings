import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rank,validateSubmission,sample,promptFor} from '../public/core.js'
import {readFileSync} from 'node:fs'
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const profiles=[{name:'牛顿',subtitle:'Isaac Newton',aliases:['Newton']}]
const make=(id,a,b,x,y)=>({version:1,board:'test',model:{id,name:id,variant:id},date:'2026-12-18',scores:[{name:a,score:x},{name:b,score:y}]})
const first=make('alpha','Newton','张三',93,80),second=make('beta','牛顿','李四',85,99)
const board={...sample().board,id:'test'}

test('one ballot per model, aliases merged, absent distinct from zero',()=>{
  const rows=rank([first,second],profiles)
  assert.deepEqual(rows.map(x=>x.average),[89,49.5,40])
  assert.equal(rows[0].count,2)
  assert.deepEqual(rows[1].scores,[null,99])
  const zero=make('gamma','牛顿','李四',0,0)
  assert.equal(rank([zero],profiles)[0].count,1)
})
test('weights renormalize, can isolate or disable a model',()=>{
  assert.equal(rank([first,second],profiles,[3,1])[0].average,91)
  assert.equal(rank([first,second],profiles,[0,20])[0].item.name,'李四')
  assert.throws(()=>rank([first,second],[],[0,0]))
})
test('sort before rounding and resolve ties by nominations',()=>{
  const r=rank([make('a','牛顿','张三',51.1,51),make('b','牛顿','张三',90,90)],[],[1,99])
  assert.equal(r[0].average,r[1].average)
  assert.equal(r[0].item.name,'牛顿')
  assert.equal(rank([make('a','牛顿','张三',40,90),make('b','牛顿','李四',50,45)])[0].count,2)
})
test('reject duplicate aliases, duplicate votes, bad counts, dates and invalid values',()=>{
  for (const bad of [make('x','牛顿','Isaac Newton',30,40),{...first,scores:[]},{...first,date:'2026-02-29'},...[-1,101,'77',2.33,null].map(n=>make('x','A','B',33,n))])
    assert.throws(()=>validateSubmission(bad,[board],[],profiles))
  assert.throws(()=>validateSubmission(first,[board],[first],profiles))
  assert.doesNotThrow(()=>validateSubmission(first,[board],[],profiles))
})
test('new topics support arbitrary nominees, prompts contain no candidates',()=>{
  const {board:b,ballot}=validateSubmission(sample(),[],[])
  assert.equal(ballot.board,b.id)
  assert.doesNotMatch(promptFor(b),/印刷术|电子书/)
  assert.throws(()=>validateSubmission(sample(),[b],[]))
})
test('published data reproduce per-model lists and the union',()=>{
  for(const id of ['scientists','inventions','space']){
    const b=read('data/boards/'+id+'.json')
    const profiles=read('data/profiles/'+id+'.json')
    const votes=['qwen','llama','gemma','mistral'].map(m=>read('data/ballots/'+id+'.'+m+'.json'))
    const rows=rank(votes,profiles)
    assert.equal(rows.reduce((s,r)=>s+r.count,0),4*b.limit)
    for(let i=0;i<4;i++){
      const single=rank(votes,profiles,votes.map((_,j)=>+(i===j)))
      assert.deepEqual(single.slice(0,b.limit).map(r=>r.average),votes[i].scores.map(s=>s.score).sort((a,b)=>b-a))
    }
    if(id==='scientists'){
      assert.equal(rows.length,42)
      assert.deepEqual(rows[0].scores,[97,95,98,95])
      assert.equal(rows[0].average,96.3)
    }
  }
})
