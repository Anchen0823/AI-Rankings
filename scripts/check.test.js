import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateSubmission,sample,promptFor} from './ballots.js'
import {rank,weightingFor,abilityWeights,resolveWeights,weightMode} from '../public/core.js'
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

const registry=read('data/capabilities.json')
const astra=read('submissions/scientists.gpt-6-3-astra.json')
const panel=[astra,...['qwen','gemma','llama','mistral'].map(id=>read('data/ballots/scientists.'+id+'.json'))]
const scientists=read('data/profiles/scientists.json')
const defaults=weightingFor(panel,registry).models.map(m=>m.weight)

test('use a common scale, matched variants and a separately labeled proxy',()=>{
  assert.deepEqual(defaults,[100,46,39,37,33])
  assert.deepEqual(abilityWeights([100,0]),abilityWeights([200,100]))
  assert.deepEqual(abilityWeights([100,0]),[100,67])
  assert.deepEqual(abilityWeights([100]),[100])
  assert.throws(()=>abilityWeights([95,null]))
  assert.equal(weightingFor(panel,registry).models.at(-1).match,'proxy')
  assert.throws(()=>weightingFor([first],registry))
  assert.throws(()=>weightingFor([{model:{...astra.model,variant:'unknown'}}],registry))
  assert.throws(()=>validateSubmission({...astra,weight:100},[read('data/boards/scientists.json')],[]))
})

test('Astra contributes exactly 20 unchanged explanations across 45 matching people',()=>{
  const rows=rank(panel,scientists,defaults)
  assert.equal(rows.length,45)
  assert.ok(rows.every(r=>r.item.portrait!=null&&r.item.period))
  assert.equal(rows.reduce((s,r)=>s+r.count,0),100)
  const originals=rows.map(r=>r.entries[0]).filter(Boolean).sort((a,b)=>a.order-b.order)
  assert.equal(originals.length,20)
  assert.deepEqual(originals.map(({order,...entry})=>entry),astra.scores)
  assert.ok(originals.every(e=>e.reason?.length))
  assert.deepEqual(rows.filter(r=>r.count===1 && r.entries[0]).map(r=>r.item.subtitle),
    ['Ludwig Boltzmann','Werner Heisenberg','Francis Crick'])
  assert.equal(rows[0].average,97.8)
  assert.equal(rows[0].item.subtitle,'Isaac Newton')
  const equal=rank(panel,scientists)
  assert.equal(rows.find(r=>r.item.subtitle==='Alan Turing').position,17)
  assert.equal(equal.find(r=>r.item.subtitle==='Alan Turing').position,21)
  for (const r of rows) {
    const expected=r.scores.reduce((sum,x,i)=>sum+Math.round((x??0)*10)*defaults[i],0)
    assert.equal(r.average,Math.round(expected/255)/10)
  }
})
test('new and old share links map by identity, invalid settings use ability weights',()=>{
  const decode=str=>resolveWeights(new URLSearchParams(str),panel,defaults)
  assert.deepEqual(decode('weights=10,20,30,40'),[0,10,30,20,40])
  assert.deepEqual(decode('weights=10,20,30,40,50'),[50,10,30,20,40])
  assert.deepEqual(decode('weights=gemma:70,qwen:15,gpt-6-3-astra:63'),[63,15,70,0,0])
  for(const invalid of ['','qwen:0','qwen:22,qwen:33','other:1','llama:1000','10,0','mistral:-2']) {
    assert.deepEqual(decode('weights='+invalid),defaults)
  }
  assert.equal(weightMode(decode('weighting=equal'),defaults),'equal')
  assert.equal(weightMode(decode('weights=gemma:81'),defaults),'custom')
  assert.equal(weightMode(decode(''),defaults),'ability')
})
test('zero-weight panel members cannot change tie-breaks',()=>{
  const a=make('alpha','A','B',100,100)
  const b=make('beta','B','C',100,99)
  assert.equal(rank([a,b],[],[100,0])[0].item.name,'A')
})
test('public site has read-only data access and no personal upload UI',()=>{
  const app=readFileSync('public/app.js','utf8')+readFileSync('scripts/index.template.html','utf8')
  assert.doesNotMatch(app,/提交榜单|模型接入|\/new\/main|type="file"|data-act="submit"|function submit\(/)
  assert.match(app,/模型能力/)
  assert.match(app,/加权对比/)
})
