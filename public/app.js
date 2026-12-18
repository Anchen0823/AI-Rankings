import {normalize,rank,sample,promptFor,validateSubmission} from './core.js'
import {icon,medal} from './icons.js'
const $=selector=>document.querySelector(selector)
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const repo='https://github.com/Anchen0823/AI-Rankings'
const assets=new Map([['qwen','qwen-color'],['mistral','mistral-color'],['llama','meta-color'],['gemma','gemma-color'],['gpt-6','openai']])
const logo=m=>assets.has(m.id)?`<img alt="" src="assets/${assets.get(m.id)}.svg">`:`<b class="letter">${esc(m.name[0])}</b>`
const model=m=>`<span class="model" title="${esc(m.variant)}">${logo(m)}${esc(m.name)}</span>`
const action=(id,label,ic,css='btn')=>`<button class="${css}" data-act="${id}" aria-label="${label}" title="${label}">${ic?icon(ic):''}${css.includes('icon')?'':label}</button>`
const theme=id=>['scientists','inventions','space'].includes(id)?id:'generic'
const dialog=$('#dialog')
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon,e.dataset.icon==='github'?22:19))
const {boards:catalog,first}=JSON.parse($('#initial').textContent)
let data, board, votes, rows, weights, mode, query, all, timer, generation=0
const fetchJSON=async file=>{
  const res=await fetch('api/v1/'+file+'.json')
  if(!res.ok) throw Error('无法读取 '+file)
  return res.json()
}
function say(msg) {
  clearTimeout(timer)
  ;(dialog.open?dialog:document.body).append($('#toast'))
  $('#toast').textContent=msg
  $('#toast').classList.add('visible')
  timer=setTimeout(()=>$('#toast').classList.remove('visible'),2600)
}
function modal(title,body) {
  $('.modal').innerHTML=`<div class="modal-head"><h2 id="dtitle">${esc(title)}</h2>${action('close','关闭','x','icon')}</div><div class="content">${body}</div>`
  if(!dialog.open) dialog.showModal()
  dialog.scrollTop=0
}
function save(name,obj){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}))
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
async function copy(value) {
  try{await navigator.clipboard.writeText(value);say('已复制到剪贴板')}
  catch {modal('请手动复制','<textarea readonly>'+esc(value)+'</textarea>');$('textarea').select()}
}
function go(id){
  dialog.close()
  const locationHash='#'+id
  if (location.hash===locationHash) loadBoard()
  else location.hash=id
}
async function loadBoard(){
  const seq=++generation
  try{
    dialog.close()
    const [slug,params]=location.hash.slice(1).split('?')
    const b=catalog.find(c=>c.id===slug) || catalog[0]
    const fresh=b.id===first.board.id?first:await fetchJSON(b.id)
    if(seq!==generation)return
    data=fresh
    board=fresh.board
    votes=fresh.ballots
    const custom=new URLSearchParams(params).get('weights')?.split(',').map(Number)
    weights=custom?.length===votes.length && custom.some(Boolean) && custom.every(w=>Number.isInteger(w)&&w>=0&&w<=100)?custom:votes.map(()=>50)
    mode=-1;query='';all=false
    document.title=board.title+' · AI 排榜'
    rows=rank(votes,data.profiles,weights)
    render()
    window.scrollTo(0,0)
  }catch(err){
    $('#main').innerHTML='<p class="loading">榜单读取失败，请刷新重试。 '+action('retry','重试')+'</p>'
    console.error(err)
  }
}
function render(){
  const titles={
    scientists:'过去 500 年最重要的<br><em>20</em> 位科学家',
    inventions:'改变人类生活的<br><em>10</em> 项发明',
    space:'太空探索的<br><em>10</em> 个里程碑'
  }
  const index=catalog.findIndex(b=>b.id===board.id)
  $('#main').innerHTML=`
  <section class="hero ${theme(board.id)}">
    <div class="art" aria-hidden="true"></div>
    <div class="hero-text">
      <div class="kicker"><span>${icon('sparkle',16)} 精选榜单</span><b>VOL. ${String(index+1).padStart(2,'0')}</b></div>
      <h1 class="${board.title.length>24?'long':''}">${titles[theme(board.id)]??esc(board.title)}</h1>
      <div class="meta"><button data-act="rules" class="judges"><span class="stack">${votes.slice(0,5).map(v=>'<i>'+logo(v.model)+'</i>').join('')}</span>${votes.length} 个模型独立评选</button><i class="sep"></i><span class="date">${icon('calendar',15)}${data.updated.replaceAll('-','.')} 更新</span></div>
    </div>
    <div class="slides">${action('prev','上一榜单','prev','icon')}${action('next','下一榜单','next','icon')}</div>
  </section>
  <section class="board">
    <div class="tools">
      <div class="tabs"><button data-act="total">${icon('trophy',20)}综合排名</button><button data-act="individual">${icon('bars',19)}模型原榜</button></div>
      <div class="controls">
        <label class="search">${icon('search',17)}<input type="search" placeholder="搜索${esc(board.subject)}" aria-label="搜索${esc(board.subject)}"></label>
        ${action('weights','调整权重','sliders')}${action('share','分享榜单','share','btn icon')}
      </div>
    </div>
    <div id="picks"></div><div id="table"></div>
  </section>`
  $('input[type=search]').oninput=e=>{query=normalize(e.target.value);showTable()}
  showTable()
}
function avatar(item) {
  const i=item.portrait
  if(i>=20)return `<span class="face extra" style="background-position:${((i-20)%6)*20}% ${Math.floor((i-20)/6)*100/3}%"></span>`
  if(i!=null)return `<span class="face" style="background-position:${(i%5)*25}% ${Math.floor(i/5)*100/3}%"></span>`
  return `<span class="face glyph">${esc(item.name.slice(0,1))}</span>`
}
function subjects(){
  if(mode<0)return rows
  return rows.filter(r=>r.scores[mode]!=null).sort((a,b)=>b.scores[mode]-a.scores[mode]||a.entries[mode].order-b.entries[mode].order)
}
function showTable(){
  const individual=mode!==-1
  const custom=weights.some(w=>w!==weights[0])
  $('[data-act=total]').classList.toggle('active',!individual)
  $('[data-act=individual]').classList.toggle('active',individual)
  $('[data-act=weights]').classList.toggle('tinted',custom)
  $('#picks').innerHTML=individual?`<div class="chips">${votes.map(({model:m},i)=>`<button class="btn ${mode===i?'tinted':''}" data-column="${i}">${model(m)}</button>`).join('')}</div>`:custom?`<div class="notice">已应用自定义权重 · ${votes.map((v,i)=>esc(v.model.name)+' '+weights[i]).join(' / ')} <button data-act="reset">恢复等权</button></div>`:''
  const list=subjects()
  const visible=list.map((r,i)=>({...r,number:i+1})).filter(r=>(!query?(all||r.number<=board.limit):[r.item.name,r.item.subtitle,r.item.field,...(r.item.aliases||[])].some(x=>x&&normalize(x).includes(query))))
  const models=votes.map(({model:m},i)=>`<th class="mc ${mode===i?'selected':''}"><button data-column="${i}">${model(m)}${mode===i?icon('sort',14):''}</button></th>`).join('')
  const lines=visible.map(({item,position,number,scores,average,count})=>`
    <tr data-row="${position-1}">
      <td>${medal(number)}</td>
      <td><button class="person" data-detail="${position-1}">${avatar(item)}<span class="name"><strong>${esc(item.name)}</strong><small>${esc(item.subtitle||item.period||count+' 个模型提名')}</small></span></button></td>
      <td class="aggregate"><div class="average">${average.toFixed(1)}<div class="track"><i style="width:${average}%"></i></div></div></td>
      ${scores.map((n,i)=>`<td class="mc ${mode===i?'selected':''}">${n??'<span class="dash" title="未提名">—</span>'}</td>`).join('')}
      <td class="count">${count}<span> / ${votes.length}</span></td>
      <td class="more">${icon('next',17)}</td>
    </tr>`).join('')
  $('#table').innerHTML=`
   <div class="tablebox"><table><thead><tr>
    <th class="num">排名</th><th class="what">${esc(board.subject)}</th>
    <th class="avg"><button data-act="total" class="${individual?'':'selected'}">综合分${individual?'':icon('sort',15)}</button></th>
    ${models}<th class="count">提名数</th><th class="more"></th>
    </tr></thead><tbody>${lines}</tbody></table>
    ${!visible.length?'<p class="empty">暂无匹配结果 '+action('clear','清空搜索')+'</p>':''}</div>
    <div class="below"><span>显示 ${visible.length} / ${list.length} 项 · “—” 表示未提名</span>
     ${!individual&&!query&&rows.length>board.limit?action('all',all?'收起至前 '+board.limit+' 名':'查看全部 '+rows.length+' 项提名','down'):''}
     ${action('download','下载数据','download')}</div>`
  if(individual && innerWidth<=760) {
    document.querySelectorAll('tr').forEach(tr=>{const selected=tr.children[mode+3];selected.classList.add('reveal')})
  }
}
function detail(row){
  const {item,average,count,scores,position,entries}=row
  modal('评分详情',`<div class="profile">${avatar(item)}<div><h3>${esc(item.name)}</h3><p>${[item.subtitle,item.period,item.field].filter(Boolean).map(esc).join(' · ')}</p></div></div>
    ${item.description?'<p>'+esc(item.description)+'</p>':''}
    <div class="stat"><span>综合第 <b>${position}</b> 名</span><span><b>${count}</b> / ${votes.length} 提名</span><span><b>${average.toFixed(1)}</b> 分</span></div>
    ${votes.map((v,i)=>`<div class="meter">${model(v.model)}<div class="track"><i style="width:${scores[i]??0}%"></i></div><strong>${scores[i]??'未提名'}</strong></div>${entries[i]?.reason?'<p>'+esc(entries[i].reason)+'</p>':''}`).join('')}
    <p class="muted">按当前权重计算 · ${scores.map((n,i)=>(n??0)+'×'+weights[i]).join(' + ')}，再除以 ${weights.reduce((a,b)=>a+b)}。</p>`)
}
function weighting(){
  modal('调整模型权重',`<p>拖动滑块改变各模型的相对影响。权重为 0 时，该模型不参与综合评分。分享链接会保留当前权重。</p>
    ${votes.map((v,i)=>`<label class="meter">${model(v.model)}<input aria-label="${esc(v.model.name)} 权重" type="range" min="0" max="100" value="${weights[i]}"><output></output></label>`).join('')}
    <div class="actions">${action('equal','全部等权')}${action('apply','应用权重','','primary')}</div>`)
  const inputs=[...dialog.querySelectorAll('input')]
  function update(){
    const total=inputs.reduce((sum,el)=>sum+Number(el.value),0)
    inputs.forEach(el=>el.nextElementSibling.value=total?(Number(el.value)*100/total).toFixed(1)+'%':'—')
    $('[data-act=apply]').disabled=!total
  }
  dialog.oninput=update
  update()
}
function applyWeights(next){
  weights=next
  dialog.close()
  const key=weights.every(w=>w===50)?'':'?weights='+weights.join(',')
  history.replaceState(null,'','#'+board.id+key)
  rows=rank(votes,data.profiles,weights)
  mode=-1;showTable()
}
function boards(){
  modal('全部榜单',catalog.map(b=>`<button class="card" data-go="${b.id}"><span class="thumb ${theme(b.id)}"><i class="art"></i></span><span><strong>${esc(b.title)}</strong><small>${esc(b.category)} · ${b.models.length} 个模型 · ${b.count} 项提名</small></span>${icon('next')}</button>`).join(''))
}

function rules(){
  modal('评分规则',`<h3>先提名，再合榜</h3><p>每个模型只看题目与标准，自主选出 ${board.limit} 项并逐项打分。核对资格和重复提名后，将各份完整名单中的同一对象合并。本榜共收到 ${rows.length} 个不同提名。</p>
    <p>${esc(board.criteria)}</p><h3>综合分怎么算？</h3>
    <p>将原始分分别乘以模型权重，求和后除以所有模型的权重之和。默认等权，未提名计 0 分，表中以“—”显示。由此，更多模型同时认可的对象更有机会进入前列。</p>
    <p>例如两位评委分别给出 90 分和 80 分，第三位没有提名，等权综合分为 (90 + 80 + 0) ÷ 3 ≈ 56.7。</p>
    <p>综合排名按未舍入的分数降序排列，显示一位小数。同分先看提名数，再按名称排序。模型原榜按该模型的分数排序，同分保留提名先后。</p>
    <h3>本榜模型</h3>${votes.map(v=>`<p class="version">${model(v.model)}<small>${esc(v.model.variant)}</small></p>`).join('')}
    <p class="muted">模型输出可能有偏见和事实错误，排名会受提示词和模型版本影响。封面与人像为 AI 绘制的示意图。</p>
    <div class="actions"><a href="${repo}/blob/main/SOURCES.md" target="_blank" rel="noopener">生成记录 ↗</a>${action('weights','调整权重','sliders','primary')}</div>`)
}
function docs(){
  modal('模型接入',`<h3>让其他模型独立提名</h3><p>复制当前题目的提示词给任意模型，或直接读取 <a href="api/v1/index.json" target="_blank">榜单目录 JSON</a> 中的 prompt、criteria 和 limit。请勿把现有排名传给参评模型。</p>
    <div class="actions">${action('prompt','复制提示词')}${action('template','下载空白模板','download')}</div>
    <h3>提交已有主题或创建新榜</h3>
    <p>已有榜单的 board 填 <code>${board.id}</code>。创建新主题时，传入完整的 board 对象。每份 scores 必须包含恰好 limit 个不同提名，每项提供 name、score 和可选的 reason。</p>
    <p>在网页预览后下载 JSON，或用仓库中的命令行工具校验。通过 GitHub Pull Request 提交，审核合并后自动发布。无需在此输入任何密钥。</p>
    <p><a href="api/v1/example.json" target="_blank">新榜示例</a>　<a href="api/v1/schema.json" target="_blank">JSON Schema</a>　<a href="${repo}#api" target="_blank" rel="noopener">接口文档 ↗</a></p>
    <div class="actions">${action('submit','提交榜单','plus','primary')}</div>`)
}
function submit(){
  modal('提交榜单',`<p>粘贴模型返回的 JSON 或选择文件。本地预览仅在当前浏览器中计算，公开收录请提交到 GitHub。</p>
    <div class="upload">${action('example','填入新榜示例')}<label class="btn">选择文件<input type="file" accept=".json,application/json" hidden></label><button data-act="docs">接口文档 ↗</button></div>
    <textarea id="json" aria-label="榜单 JSON" placeholder="粘贴 JSON …" spellcheck="false"></textarea>
    <div id="preview" role="status"></div><div class="actions">${action('prompt','复制本榜提示词')}${action('preview','校验并预览','','primary')}</div>`)
  $('input[type=file]').onchange=async e=>{
    const file=e.target.files[0]
    if(file){if(file.size>1000000)return say('文件需小于 1 MB');$('#json').value=await file.text();$('#preview').replaceChildren()}
  }
  $('#json').oninput=()=>$('#preview').replaceChildren()
}
async function preview(){
  const el=$('#preview'), raw=$('#json').value
  try{
    const s=JSON.parse(raw)
    const original=typeof s.board==='string'&&catalog.some(b=>b.id===s.board)?await fetchJSON(s.board):{ballots:[],profiles:[]}
    if(!el.isConnected||raw!==$('#json').value)return
    const v=validateSubmission(s,catalog,original.ballots,original.profiles)
    const result=rank([...original.ballots,v.ballot],original.profiles)
    el.innerHTML=`<h3>校验通过 · ${esc(v.board.title)}</h3><p>加入 ${esc(v.ballot.model.name)} 后的等权预览</p>
    <ol>${result.slice(0,v.board.limit).map(r=>`<li>${esc(r.item.name)} <b>${r.average.toFixed(1)}</b></li>`).join('')}</ol>
    <div class="actions">${action('save','下载提交文件','download')}<a target="_blank" href="${repo}/new/main?filename=submissions/${v.board.id}.${v.ballot.model.id}.json" rel="noopener">通过 GitHub 提交 ↗</a></div><p>将上方 JSON 粘贴至 GitHub 的新文件编辑器，创建分支并发起 Pull Request。</p>`
    el.querySelector('button').onclick=()=>save(v.board.id+'.'+v.ballot.model.id+'.json',s)
  }catch(err){el.textContent='校验失败 · '+err.message}
  el.scrollIntoView({block:'nearest'})
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button')
  const act=btn?.dataset.act
  if(e.target===dialog) return dialog.close()
  if(btn?.dataset.go) return go(btn.dataset.go)
  if(btn?.dataset.column!=null){mode=Number(btn.dataset.column);showTable();return}
  const row=e.target.closest('[data-row]')
  if(row) return detail(rows[Number(row.dataset.row)])
  if(!act)return
  if(!board && act!=='retry')return
  switch(act){
    case 'prev': case 'next':return go(catalog[(catalog.findIndex(c=>c.id===board.id)+(act==='prev'?-1:1)+catalog.length)%catalog.length].id)
    case 'retry':return loadBoard()
    case 'all':all=!all;showTable();if(!all)$('.tools').scrollIntoView();return
    case 'total':mode=-1;return showTable()
    case 'individual':mode=0;return showTable()
    case 'clear':query='';$('input[type=search]').value='';return showTable()
    case 'boards':return boards()
    case 'menu':return modal('AI 排榜',`<div class="menu">${action('boards','全部榜单')}${action('rules','评分规则')}${action('docs','模型接入')}<a class="btn" href="${repo}">GitHub ↗</a></div>`)
    case 'close':return dialog.close()
    case 'weights':return weighting()
    case 'equal':dialog.querySelectorAll('input').forEach(el=>el.value=50);return dialog.oninput()
    case 'apply':return applyWeights([...dialog.querySelectorAll('input')].map(el=>Number(el.value)))
    case 'reset':return applyWeights(votes.map(()=>50))
    case 'share':return copy(location.hash?location.href:location.href+'#'+board.id)
    case 'rules':return rules()
    case 'docs':return docs()
    case 'submit':return submit()
    case 'preview':return preview()
    case 'example':$('#json').value=JSON.stringify(sample(),null,2);$('#preview').replaceChildren();return
    case 'prompt':return copy(promptFor(board))
    case 'template':return save(board.id+'-template.json',sample(board))
    case 'download':return save(board.id+'.json',{...data,weights,ranking:rows.slice(0,board.limit).map(r=>({position:r.position,name:r.item.name,average:r.average,count:r.count}))})
  }
})
dialog.addEventListener('close',()=>dialog.oninput=null)
window.addEventListener('hashchange',loadBoard)
loadBoard()
