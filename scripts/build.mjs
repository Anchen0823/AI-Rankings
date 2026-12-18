import {readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync} from 'node:fs'
import {validateBoard, validateSubmission, sample, promptFor} from './ballots.js'
import {rank, weightingFor} from '../public/core.js'
const read = file => JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const write = (path,data) => writeFileSync(path,JSON.stringify(data,null,2)+'\n')
function readDir(dir) {
  return readdirSync(dir).filter(f=>f.endsWith('.json')).sort().map(f=>[f,read(dir+'/'+f)])
}
const boards = readDir('data/boards').map(([file,data])=>{
  const b = validateBoard(data)
  if (file !== b.id+'.json') throw Error('榜单文件名应为 '+b.id+'.json')
  return b
})
const profiles = new Map(readDir('data/profiles').map(([file,items])=>[file.slice(0,-5),items]))
const ballots = []
function accept(data,file) {
  const {board,ballot} = validateSubmission(data,boards,ballots,profiles.get(data.board))
  if (file && file !== ballot.board+'.'+ballot.model.id+'.json') throw Error('请以 boardId.modelId.json 命名 '+file)
  ballots.push(ballot)
  return {board,ballot}
}
// Read topic definitions before dependent ballots, irrespective of file names.
const submissions=[...readDir('data/ballots'),...readDir('submissions')]
for(const [file,data] of submissions.filter(([,s])=>typeof s.board!=='string')){
  const {board}=accept(data,file)
  boards.push(board)
}
for(const [file,data] of submissions.filter(([,s])=>typeof s.board==='string')) accept(data,file)
const [action,input] = process.argv.slice(2)
const registry = read('data/capabilities.json')
if (action==='prompt') {
  const board=boards.find(b=>b.id===input)
  if(!board)throw Error('请选择已收录的主题 ID')
  console.log(promptFor(board))
} else if (action) {
  if (!['check','import'].includes(action) || !input) throw Error('node scripts/build.mjs check|import submission.json')
  const data = read(input)
  const {board,ballot} = accept(data)
  const dest = 'submissions/'+board.id+'.'+ballot.model.id+'.json'
  if (existsSync(dest)) throw Error('目标文件已存在')
  if(registry.models[ballot.model.id]?.variant!==ballot.model.variant)
    console.warn('该版本还未核实能力来源，发布前须完善 data/capabilities.json')
  if (action === 'import') write(dest,data)
  console.log(action === 'import' ? '已导入' : '验证通过',board.title,ballot.model.name,dest)
}
const ids = ['scientists','inventions','space']
const priority = (arr,key) => arr.indexOf(key)<0 ? 1000 : arr.indexOf(key)
if (!action) {
  const dir = 'public/api/v1/'
  mkdirSync(dir,{recursive:true})
  boards.sort((a,b)=>priority(ids,a.id)-priority(ids,b.id))
  const index = boards.map(board=>{
    const votes = ballots.filter(v=>v.board===board.id)
    votes.sort((a,b)=>registry.models[b.model.id]?.index - registry.models[a.model.id]?.index)
    const weighting=weightingFor(votes,registry)
    const weights=weighting.models.map(m=>m.weight)
    const people=profiles.get(board.id)||[]
    const rows=rank(votes,people,weights)
    const ranking = rows.slice(0,board.limit).map(({item,position,average,count})=>({name:item.name,position,average,count}))
    const updated = votes.map(v=>v.date).sort().at(-1)
    write(dir+board.id+'.json',{version:1,board,profiles:people,ballots:votes,weighting,weights,ranking,updated})
    return {...board,count:rows.length,models:votes.map((v,i)=>({...v.model,weight:weights[i]})),updated,url:board.id+'.json'}
  })
  write(dir+'index.json',{version:1,boards:index})
  write(dir+'example.json',sample())
  // Keep the first view usable without two additional round trips.
  const template=readFileSync('scripts/index.template.html','utf8')
  const initial={boards:index,first:read(dir+index[0].url)}
  const safe=JSON.stringify(initial).replaceAll('<','\\u003c')
  writeFileSync('public/index.html',template.replace('<!--bootstrap-->',()=>safe))
  console.log(index.map(b=>b.title+' × '+b.models.length).join('\n'))
}
