import {readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync} from 'node:fs'
import {validateBoard, validateSubmission, rank, sample} from '../public/core.js'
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
if (action) {
  if (!['check','import'].includes(action) || !input) throw Error('node scripts/build.mjs check|import submission.json')
  const data = read(input)
  const {board,ballot} = accept(data)
  const dest = 'submissions/'+board.id+'.'+ballot.model.id+'.json'
  if (existsSync(dest)) throw Error('目标文件已存在')
  if (action === 'import') write(dest,data)
  console.log(action === 'import' ? '已导入' : '验证通过',board.title,ballot.model.name,dest)
}
const ids = ['scientists','inventions','space']
const models = ['qwen','llama','gemma','mistral']
const priority = (arr,key) => arr.indexOf(key)<0 ? 1000 : arr.indexOf(key)
if (!action) {
  const dir = 'public/api/v1/'
  mkdirSync(dir,{recursive:true})
  boards.sort((a,b)=>priority(ids,a.id)-priority(ids,b.id))
  const index = boards.map(board=>{
    const votes = ballots.filter(v=>v.board===board.id).sort((a,b)=>priority(models,a.model.id)-priority(models,b.model.id))
    const people=profiles.get(board.id)||[]
    const rows=rank(votes,people)
    const ranking = rows.slice(0,board.limit).map(({item,position,average,count})=>({name:item.name,position,average,count}))
    const updated = votes.map(v=>v.date).sort().at(-1)
    write(dir+board.id+'.json',{version:1,board,profiles:people,ballots:votes,ranking,updated})
    return {...board,count:rows.length,models:votes.map(v=>v.model),updated,url:board.id+'.json'}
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
