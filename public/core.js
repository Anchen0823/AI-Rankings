// One implementation for the public preview, local importer and GitHub Actions.
function check(condition, message) {
  if (!condition) throw new Error(message)
}
function object(value, keys, label) {
  check(value && typeof value === 'object' && !Array.isArray(value), label + ' 必须是对象')
  for (const k of Object.keys(value)) check(keys.includes(k), label + ' 不支持字段 ' + k)
}
function str(value, label, limit) {
  check(typeof value === 'string' && value.trim() === value && value.length && [...value].length <= limit && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value),
    label + ' 需要 1–' + limit + ' 个字符，不能有首尾空格或控制符')
}
function slug(value, label) {
  check(typeof value === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(value) && !/^(index|schema|example|con|aux|nul|prn|com\d|lpt\d)$/.test(value),
    label + ' 需要小写字母开头，限 48 位小写字母、数字或连字符，不能使用保留名')
}
export function validateBoard(b) {
  object(b, ['id','title','category','subject','criteria','prompt','limit'], 'board')
  slug(b.id, 'board.id')
  str(b.title, 'title', 60)
  str(b.category, 'category', 12)
  str(b.subject, 'subject', 10)
  str(b.criteria, 'criteria', 500)
  check(Number.isInteger(b.limit) && b.limit>=2 && b.limit<=100, 'limit 需要 2–100 的整数')
  str(b.prompt, 'prompt', 1000)
  return b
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
    if(item.portrait!=null) check(Number.isInteger(item.portrait)&&item.portrait>=0&&item.portrait<44,'无效头像')
    for(const name of [item.name,item.subtitle,...(item.aliases||[])].filter(Boolean)){
      str(name,'别名',120)
      const key=normalize(name)
      check(!lookup.has(key)||lookup.get(key)===item, '别名冲突 '+name)
      lookup.set(key,item)
    }
  }
  return lookup
}
export function validateSubmission(s, boards, ballots, profiles=[]) {
  object(s, ['version','board','model','date','scores'], '提交')
  check(s.version === 1, 'version 必须为 1')
  let board
  if (typeof s.board === 'string') {
    board = boards.find(b => b.id === s.board)
    check(board, '没有找到榜单 ' + s.board + '，新榜请传完整的 board 对象')
  } else {
    board = validateBoard(s.board)
    check(!boards.some(b => b.id === board.id), '榜单已存在，请将 board 写成已有榜单 ID')
  }
  object(s.model, ['id','name','variant'], 'model')
  slug(s.model.id, 'model.id')
  str(s.model.name, 'model.name', 32)
  str(s.model.variant, 'model.variant', 160)
  check(!ballots.some(v => v.board === board.id && (v.model.id === s.model.id || v.model.name.toLowerCase() === s.model.name.toLowerCase())), '该模型已在本榜评分，请勿重复提交')
  check(typeof s.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.date) && Number.isFinite(Date.parse(s.date)) && new Date(s.date).toISOString().slice(0,10) === s.date, 'date 应为有效日期 YYYY-MM-DD')
  check(Array.isArray(s.scores), 'scores 必须是数组')

  check(s.scores.length === board.limit, '请独立提名并评分，正好需要 '+board.limit+' 项')
  const names = new Set(), lookup=profilesByName(profiles)
  for (const row of s.scores) {
    object(row, ['name','score','reason'], '评分项')
    str(row.name, '提名 name', 100)
    const key=normalize(lookup.get(normalize(row.name))?.name ?? row.name)
    check(key && !names.has(key), '名称重复或重复提名同一对象 '+row.name)
    names.add(key)
    check(Number.isFinite(row.score) && row.score >= 0 && row.score <= 100 && Number.isInteger(row.score*10), row.name + ' 的 score 应为 0–100 的数字，最多一位小数')
    if (row.reason !== undefined) str(row.reason, 'reason', 500)
  }
  return {board, ballot:{...s, board:board.id}}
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
  return rows.sort((a,b)=>b.sum-a.sum||b.count-a.count||normalize(a.item.name).localeCompare(normalize(b.item.name),'en'))
    .map((row,i)=>({...row,position:i+1}))
}
export function sample(board) {
  return {
    version:1, board:board?.id ?? {
      id:'reading', title:'改变阅读方式的两项发明', category:'文化', subject:'发明', limit:2,
      criteria:'依据知识传播覆盖面和阅读成本的变化评分。',prompt:'哪两项发明最深刻地改变了阅读方式？'
    },
    model:{id:'example-model',name:'示例模型',variant:'请替换为实际模型版本'},
    date:new Date().toISOString().slice(0,10),
    scores:board?Array.from({length:board.limit},()=>({name:'',score:null})):[{name:'印刷术',score:97},{name:'电子书',score:89}]
  }
}
export function promptFor(board) {
  return board.prompt+'\n'+board.criteria+'\n请独立选出 '+board.limit+' 项，不参考其他榜单。按重要程度从高到低列出，给每项打 0–100 分，至多保留一位小数。名称完整，不能重复。请替换 model 的 id、name 和 variant，注明真实模型版本。可在每项添加 reason 解释理由。只返回完整 JSON。\n'+JSON.stringify(sample(board),null,2)
}
