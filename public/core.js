// Shared scoring rules for Pages, the build and command-line tooling.
export function check(condition, message) {
  if (!condition) throw new Error(message)
}
export function object(value, keys, label) {
  check(value && typeof value === 'object' && !Array.isArray(value), label + ' 必须是对象')
  for (const k of Object.keys(value)) check(keys.includes(k), label + ' 不支持字段 ' + k)
}
export function str(value, label, limit) {
  check(typeof value === 'string' && value.trim() === value && value.length && [...value].length <= limit && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value),
    label + ' 需要 1–' + limit + ' 个字符，不能有首尾空格或控制符')
}
export function normalize(name) {
  return name.normalize('NFKC').toLowerCase().replace(/[·•・\s]/gu,'')
}
export function profilesByName(profiles=[]) {
  const lookup = new Map()
  for (const item of profiles) {
    object(item,['name','subtitle','period','description','field','portrait','aliases'],'资料')
    str(item.name,'name',100)
    for(const k of ['subtitle','period','description','field']) if(item[k]!=null) str(item[k],k,500)
    if(item.portrait!=null) check(Number.isInteger(item.portrait)&&item.portrait>=0&&item.portrait<47,'无效头像')
    for(const name of [item.name,item.subtitle,...(item.aliases||[])].filter(Boolean)){
      str(name,'别名',120)
      const key=normalize(name)
      check(!lookup.has(key)||lookup.get(key)===item, '别名冲突 '+name)
      lookup.set(key,item)
    }
  }
  return lookup
}
// The index is an interval scale. Only differences enter the weight formula.
export const factorPer100 = 1.5
export function abilityWeights(indexes) {
  check(indexes.length && indexes.every(Number.isFinite),'缺少有效的能力指数')
  const best = Math.max(...indexes)
  return indexes.map(value=>Math.max(1,Math.round(100 * factorPer100 ** ((value-best)/100))))
}
export function weightingFor(votes, registry) {
  const {models,...source} = registry
  const entries=votes.map(({model})=>{
    const ref=Object.hasOwn(models,model.id) && models[model.id]
    check(ref && ref.variant===model.variant,'请先在 data/capabilities.json 核对模型版本 '+model.id)
    check(['base','effort','proxy','exact'].includes(ref.match) && /^[a-z0-9-]+$/.test(ref.slug),'请核实能力来源 '+model.id)
    return {id:model.id,...ref}
  })
  const points=abilityWeights(entries.map(m=>m.index))
  return {...source,method:'progress-v1',factorPer100,models:entries.map((m,i)=>({...m,weight:points[i]}))}
}
export function resolveWeights(params, votes, defaults) {
  const ids=votes.map(v=>v.model.id)
  if(params.get('weighting')==='equal')return ids.map(()=>50)
  const input=params.get('weights')
  if(!input) return defaults.slice()
  const parts=input.split(',')
  const valid=s=>/^(?:100|[1-9]?\d)$/.test(s)
  if(parts.every(valid)){
    // Legacy positional links used publication order, before the new column order.
    const order=['qwen','llama','gemma','mistral','gpt-6-3-astra']
    if([4,5].includes(parts.length)&&parts.some(Number)&&order.slice(0,parts.length).every(id=>ids.includes(id)))
      return ids.map(id=>Number(parts[order.indexOf(id)]??0))
  }
  const byId=new Map()
  for(const part of parts){
    const [id,w,...rest]=part.split(':')
    if(!ids.includes(id)||byId.has(id)||rest.length||!valid(w))return defaults.slice()
    byId.set(id,Number(w))
  }
  const weights=ids.map(id=>byId.get(id)??0)
  return weights.some(Boolean)?weights:defaults.slice()
}
export function weightMode(weights,defaults) {
  if(weights.every((w,i)=>w===defaults[i]))return 'ability'
  return weights.every(w=>w===weights[0])?'equal':'custom'
}
export function rank(ballots, profiles=[], weights=ballots.map(()=>1)) {
  const denominator=weights.reduce((a,b)=>a+b,0)
  check(ballots.length && weights.length===ballots.length && denominator>0 && weights.every(w=>Number.isInteger(w)&&w>=0&&w<=100),'至少需要一个正权重，权重应为 0–100 的整数')
  const people=new Map(), lookup=profilesByName(profiles)
  ballots.forEach((v,i)=>{
    v.scores.forEach((entry,j)=>{
      const item=lookup.get(normalize(entry.name)) || {name:entry.name}
      const key=normalize(item.name)
      if(!people.has(key)) people.set(key,{item, entries:ballots.map(()=>null)})
      const row=people.get(key)
      check(row.entries[i]===null,'重复提名 '+entry.name)
      row.entries[i]={...entry, order:j+1}
    })
  })
  const rows=Array.from(people.values(),row=>{
    const scores=row.entries.map(r=>r?.score??null)
    const sum=scores.reduce((a,x,i)=>a+(x===null?0:Math.round(x*10)*weights[i]),0)
    const count=scores.filter(v=>v!=null).length
    return {...row,scores,count,sum,average:Math.round(sum/denominator)/10}
  })
  const activeCount=r=>r.entries.filter((e,i)=>e&&weights[i]>0).length
  return rows.sort((a,b)=>b.sum-a.sum||activeCount(b)-activeCount(a)||normalize(a.item.name).localeCompare(normalize(b.item.name),'en'))
    .map((row,i)=>({...row,position:i+1}))
}
