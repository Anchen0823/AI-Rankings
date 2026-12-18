import {check, str, object, normalize, profilesByName} from '../public/core.js'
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
