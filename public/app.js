import {normalize,rank,resolveWeights,weightMode} from './core.js'
import {icon,medal} from './icons.js'
const $=selector=>document.querySelector(selector)
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const repo='https://github.com/Anchen0823/AI-Rankings'
const assets=new Map([['qwen','qwen-color'],['mistral','mistral-color'],['llama','meta-color'],['gemma','gemma-color'],['gpt-6-3-astra','openai'],['gpt-6','openai']])
const logo=m=>assets.has(m.id)?`<img alt="" src="assets/${assets.get(m.id)}.svg">`:`<b class="letter">${esc(m.name[0])}</b>`
const model=m=>`<span class="model" title="${esc(m.variant)}">${logo(m)}${esc(m.name)}</span>`
const action=(id,label,ic,css='btn')=>`<button class="${css}" data-act="${id}" aria-label="${label}" title="${label}">${ic?icon(ic):''}${css.includes('icon')?'':label}</button>`
const theme=id=>['scientists','inventions','space'].includes(id)?id:'generic'
const dialog=$('#dialog')
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon,e.dataset.icon==='github'?22:19))
const {boards:catalog,first}=JSON.parse($('#initial').textContent)
let data, board, votes, rows, weights, mode, query, all, timer, generation=0
let baseline, standard, omitted
const total=values=>values.reduce((sum,w)=>sum+w,0)
const percent=(w,i)=>total(w)?(w[i]*100/total(w)).toFixed(1)+'%':'—'
const weightLabels={ability:'能力加权',equal:'等权对照',custom:'自定义权重'}
const policy=()=>weightMode(weights,data.weights)
const label=()=>weightLabels[policy()]
const COMPARE=-2
const SUMMARY=-1
function compareWith(id){
  omitted=votes.length>1?votes.findIndex(v=>v.model.id===id):-1
  const comparison=omitted<0?votes.map(()=>1):data.weights.map((w,i)=>i===omitted?0:w)
  baseline=new Map(rank(votes,data.profiles,comparison).map(r=>[r.item.name,r]))
}
const reference=()=>omitted<0?'等权':'对照'
function syncLink(){
  const params=new URLSearchParams()
  if(mode===COMPARE){
    params.set('view','compare')
    if(omitted>=0)params.set('omit',votes[omitted].model.id)
  }
  if(mode>=0)params.set('model',votes[mode].model.id)
  if(policy()==='equal') params.set('weighting','equal')
  if(policy()==='custom') params.set('weights',votes.map((v,i)=>v.model.id+':'+weights[i]).join(','))
  history.replaceState(null,'','#'+board.id+(params.size?'?'+params:''))
}
function changeMode(index) {
  mode=index
  query=''
  $('input[type=search]').value=''
  all=false
  syncLink()
  showTable()
}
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
  dialog.oninput=null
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
    const options=new URLSearchParams(params)
    weights=resolveWeights(options,votes,data.weights)
    mode=options.get('view')==='compare'?COMPARE:votes.findIndex(v=>v.model.id===options.get('model'))
    query='';all=false
    compareWith(options.get('omit'))
    standard=rank(votes,data.profiles,data.weights)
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
      <div class="meta"><button data-act="models" class="judges"><span class="stack">${votes.slice(0,5).map(v=>'<i>'+logo(v.model)+'</i>').join('')}</span>${votes.length} 个模型独立评选</button><i class="sep"></i><span class="date">${icon('calendar',15)}${data.updated.replaceAll('-','.')} 更新</span></div>
    </div>
    <div class="slides">${action('prev','上一榜单','prev','icon')}${action('next','下一榜单','next','icon')}</div>
  </section>
  <section class="board">
    <div class="tools">
      <div class="tabs"><button data-act="total">${icon('trophy',20)}综合排名</button><button data-act="individual">${icon('bars',19)}模型原榜</button><button data-act="compare">${icon('compare',19)}加权对比</button></div>
      <div class="controls">
        <label class="search">${icon('search',17)}<input type="search" placeholder="搜索${esc(board.subject)}" aria-label="搜索${esc(board.subject)}"></label>
        <button class="btn" data-act="weights" aria-label="调整权重"></button>
      </div>
    </div>
    <div id="picks"></div><div id="table"></div>
  </section>`
  $('input[type=search]').oninput=e=>{query=normalize(e.target.value);showTable()}
  showTable()
}
function avatar(item) {
  const i=item.portrait
  if(i>=44)return '<span class="face additions" style="background-position:'+((i-44)*50)+'% 0"></span>'
  if(i>=20)return `<span class="face extra" style="background-position:${((i-20)%6)*20}% ${Math.floor((i-20)/6)*100/3}%"></span>`
  if(i!=null)return `<span class="face" style="background-position:${(i%5)*25}% ${Math.floor(i/5)*100/3}%"></span>`
  return `<span class="face glyph">${esc(item.name.slice(0,1))}</span>`
}

function person(item,count) {
  return `<button class="person">${avatar(item)}<span class="name"><strong>${esc(item.name)}</strong><small>${esc(item.subtitle||item.period||count+' 个模型提名')}</small></span></button>`
}
function score(value) {
  return `<div class="average">${value.toFixed(1)}<div class="track"><i style="width:${value}%"></i></div></div>`
}
function compareTable(list) {
  const head=`<th class="num">加权排名</th><th class="what">${esc(board.subject)}</th>
    <th>${reference()}排名</th><th>名次变化</th><th class="compare-score">${reference()}分</th><th class="compare-score">加权分</th><th class="more"></th>`
  const body=list.map(({item,count,position,average})=>{
    const eq=baseline.get(item.name)
    const delta=eq.position-position
    const status=eq.position>board.limit&&position<=board.limit?'进入前 '+board.limit:
      eq.position<=board.limit&&position>board.limit?'跌出前 '+board.limit:''
    return `<tr data-row="${position-1}"><td>${medal(position)}</td>
      <td>${person(item,count)}</td><td>${eq.position}</td>
      <td><span class="delta ${delta>0?'rise':delta<0?'fall':''}">${delta?(delta>0?'↑ ':'↓ ')+Math.abs(delta):'持平'}</span>
        ${status?'<small class="moved">'+status+'</small>':''}</td>
      <td class="compare-score">${eq.average.toFixed(1)}</td>
      <td class="compare-score selected">${average.toFixed(1)}</td><td class="more">${icon('next',17)}</td></tr>`
  }).join('')
  return {head,body,css:'compare-table'}
}
function singleTable(list) {
  const hasReasons=votes[mode].scores.some(s=>s.reason)
  const head=`<th class="num">排名</th><th class="what">${esc(board.subject)}</th>
    <th class="avg">模型评分</th>${hasReasons?'<th class="reason">提名理由</th>':''}
    <th class="ref-rank">综合排名</th><th class="more"></th>`
  const body=list.map(({number,item,entries,scores,position,count})=>{
    const reason=entries[mode].reason
    return `<tr data-row="${position-1}"><td>${medal(number)}</td>
      <td>${person(item,count)}</td><td class="aggregate">${score(scores[mode])}</td>
      ${hasReasons?`<td class="reason">${esc(reason||'未附理由')}</td>`:''}
      <td class="ref-rank">${position}</td><td class="more">${icon('next',17)}</td></tr>`
  }).join('')
  return {head,body,css:'single-table'+(hasReasons?' with-reasons':'')}
}
function totalTable(list) {
  const models=votes.map(({model:m},i)=>`<th class="mc">
    <button data-column="${i}" aria-label="${esc(m.name)}">${model(m)}<small>权重 ${percent(weights,i)}</small></button>
    </th>`).join('')
  const head=`<th class="num">排名</th><th class="what">${esc(board.subject)}</th>
    <th class="avg"><span class="selected sort-label">综合分${icon('sort',15)}</span></th>
    ${models}<th class="count">提名数</th><th class="more"></th>`
  const body=list.map(({item,position,scores,average,count})=>`
    <tr data-row="${position-1}"><td>${medal(position)}</td>
      <td>${person(item,count)}</td><td class="aggregate">${score(average)}</td>
      ${scores.map(n=>`<td class="mc">${n??'<span class="dash" title="未提名">—</span>'}</td>`).join('')}
      <td class="count">${count}<span> / ${votes.length}</span></td>
      <td class="more">${icon('next',17)}</td>
    </tr>`).join('')
  return {head,body,css:'total-table'}
}
function showTable() {
  const individual=mode>=0,compare=mode===COMPARE
  const active=individual?'individual':compare?'compare':'total'
  document.querySelectorAll('.tabs button').forEach(el=>{
    el.classList.toggle('active',el.dataset.act===active)
    el.setAttribute('aria-pressed',el.dataset.act===active)
  })
  const control=$('.controls [data-act=weights]')
  control.hidden=compare
  control.classList.toggle('tinted',policy()!=='ability')
  control.innerHTML=icon('sliders',17)+label()+icon('down',14)
  const list=individual?rows.filter(r=>r.scores[mode]!=null)
    .sort((a,b)=>b.scores[mode]-a.scores[mode]||a.entries[mode].order-b.entries[mode].order):compare?standard:rows
  const picks=$('#picks')
  if(individual) {
    const variant=votes[mode].model.variant
    picks.innerHTML=`<div class="chips">${votes.map(({model:m},i)=>`<button class="btn ${mode===i?'tinted':''}" data-column="${i}" aria-pressed="${mode===i}">${model(m)}</button>`).join('')}</div>
      <div class="explain">${esc(variant)} · ${votes[mode].scores.length} 项提名 · ${votes[mode].scores.some(r=>r.reason)?'含模型原评语':'按原始分排序'}</div>`
  } else if(compare) {
    const changed=standard.slice(0,board.limit).filter(r=>baseline.get(r.item.name).position>board.limit).length
    const comparison=omitted<0?'从等权切换至能力加权':'恢复 '+esc(votes[omitted].model.name)+' 的默认权重'
    picks.innerHTML=`<div class="notice reference">
      <label>对照组<select aria-label="选择对照组"><option value="">全部等权</option>
        ${votes.length>1?votes.map((v,i)=>`<option value="${v.model.id}" ${i===omitted?'selected':''}>不计 ${esc(v.model.name)}</option>`).join(''):''}
      </select></label>
      <span>${comparison}，前 ${board.limit} 名有 <b>${changed}</b> 项更替。</span>
      <button data-act="models">权重依据 ↗</button></div>`
    picks.querySelector('select').onchange=e=>{compareWith(e.target.value);syncLink();showTable();picks.querySelector('select').focus({preventScroll:true})}
  } else {
    picks.innerHTML=policy()==='ability'?'':`<div class="notice">当前为${label()} · ${votes.map((v,i)=>esc(v.model.name)+' '+percent(weights,i)).join(' / ')} <button data-act="reset">恢复能力加权</button></div>`
  }
  const visible=list.map((r,i)=>({...r,number:i+1})).filter(r=>query?
    [r.item.name,r.item.subtitle,r.item.field,...(r.item.aliases||[]),...r.entries.map(e=>e?.name)].some(x=>x&&normalize(x).includes(query)):
    (compare||all||r.number<=board.limit))
  const {head,body,css}=(individual?singleTable:compare?compareTable:totalTable)(visible)
  $('#table').innerHTML=`
    <div class="tablebox"><table class="${css}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
      ${!visible.length?'<p class="empty">暂无匹配结果 '+action('clear','清空搜索')+'</p>':''}</div>
    <div class="below"><span>显示 ${visible.length} / ${list.length} 项${mode===SUMMARY?' · “—” 表示未提名':''}</span>
     ${mode===SUMMARY&&!query&&rows.length>board.limit?action('all',all?'收起至前 '+board.limit+' 名':'查看全部 '+rows.length+' 项提名','down'):''}
     ${action('download','下载数据','download')}</div>`
}
function detail(row) {
  const {item,average,count,scores,position,entries}=row
  const values=mode===COMPARE?data.weights:weights
  const base=baseline.get(item.name)
  const summary=mode===COMPARE?'能力加权':label()
  modal('评分详情',`<div class="profile">${avatar(item)}<div><h3>${esc(item.name)}</h3><p>${[item.subtitle,item.period,item.field].filter(Boolean).map(esc).join(' · ')}</p></div></div>
    ${item.description?'<p>'+esc(item.description)+'</p>':''}
    <div class="stat"><span>综合第 <b>${position}</b> 名</span><span><b>${count}</b> / ${votes.length} 提名</span><span><b>${average.toFixed(1)}</b> 分</span></div>
    ${mode===COMPARE?`<p>${omitted<0?'全部等权':'不计 '+esc(votes[omitted].model.name)} 时排名第 ${base.position}，得分 ${base.average.toFixed(1)}。</p>`:''}
    ${votes.map((v,i)=>`<div class="meter breakdown"><div>${model(v.model)}<small>权重 ${percent(values,i)}</small></div><div class="track"><i style="width:${scores[i]??0}%"></i></div><strong>${scores[i]??'未提名'}</strong></div>${entries[i]?.reason?'<blockquote>'+esc(entries[i].reason)+'</blockquote>':''}`).join('')}
    <p class="muted">${summary} · (${scores.map((n,i)=>(n??0)+' × '+values[i]).join(' + ')}) ÷ ${total(values)} ≈ ${average.toFixed(1)}</p>`)
}
function setPreset(values) {
  dialog.querySelectorAll('input').forEach((el,i)=>el.value=values[i])
  dialog.oninput()
}
function weighting() {
  modal('调整模型权重',`<p>默认按模型的通用能力分配权重。拖动滑块可重新分配，设为零即可排除该模型的评分。<button class="link" data-act="models">权重依据 ↗</button></p>
    ${votes.map((v,i)=>`<label class="meter">${model(v.model)}<input aria-label="${esc(v.model.name)} 权重" type="range" min="0" max="100" value="${weights[i]}"><output></output></label>`).join('')}
    <div class="actions">${action('ability','能力加权')}${action('equal','等权对照')}${action('apply','应用权重','','primary')}</div>`)
  const inputs=[...dialog.querySelectorAll('input')]
  dialog.oninput=()=>{
    const current=inputs.map(el=>Number(el.value))
    inputs.forEach((el,i)=>el.nextElementSibling.value=percent(current,i))
    for(const name of ['ability','equal']) {
      dialog.querySelector('[data-act='+name+']').classList.toggle('tinted',weightMode(current,data.weights)===name)
    }
    $('[data-act=apply]').disabled=!total(current)
  }
  dialog.oninput()
}
function applyWeights(next) {
  weights=next
  dialog.close()
  rows=rank(votes,data.profiles,weights)
  if(mode===COMPARE)mode=SUMMARY
  syncLink()
  showTable()
}
function downloadData() {
  const comparing=mode===COMPARE
  const summarize=r=>({position:r.position,name:r.item.name,average:r.average,count:r.count})
  const ranking=(comparing?standard:rows).slice(0,board.limit).map(summarize)
  save(board.id+'.json',{...data,weights:comparing?data.weights:weights,
    applied:comparing?'ability':policy(),ranking,
    ...(comparing?{reference:omitted<0?'equal':{omit:votes[omitted].model.id},comparison:standard.map(r=>({weighted:summarize(r),baseline:summarize(baseline.get(r.item.name))}))}:{}),
    ...(mode>=0?{selectedModel:votes[mode].model.id}:{})})
}
function boards(){
  modal('全部榜单',catalog.map(b=>`<button class="card" data-go="${b.id}"><span class="thumb ${theme(b.id)}"><i class="art"></i></span><span><strong>${esc(b.title)}</strong><small>${esc(b.category)} · ${b.models.length} 个模型 · ${b.count} 项提名</small></span>${icon('next')}</button>`).join(''))
}


function modelInfo(){
  const {url,methodology,asOf,source,models,factorPer100}=data.weighting
  const proxy=models.filter(m=>m.match==='proxy')
  const astra=models.find(m=>m.id==='gpt-6-3-astra')
  modal('模型能力与默认权重',`
    <p>采用 <a href="${esc(url)}" target="_blank" rel="noopener">${esc(source)} ↗</a>，用同一尺度比较不同年代的模型。数据快照为 ${esc(asOf)}。</p>
    <div class="judge-list">
      <div class="judge-line labels"><span>模型 / 参考版本</span><span>能力指数</span><span>默认权重</span></div>
      ${models.map((m,i)=>`<div class="judge-line">
        <button data-column="${i}" title="查看模型原榜">${model(votes[i].model)}<small>${esc(m.reference)}${m.match==='proxy'?' · 估算':''}</small></button>
        <a href="https://artificialanalysis.ai/models/${esc(m.slug)}" target="_blank" rel="noopener">${m.index}${m.match==='proxy'?'*':''} ↗</a>
        <div><b>${percent(data.weights,i)}</b><div class="track"><i style="width:${data.weights[i]}%"></i></div></div></div>`).join('')}
    </div>
    <h3>指数如何变成权重？</h3>
    <p>本站规定指数每高 100 点，权重约为原来的 ${factorPer100} 倍。最高者设为 100，其余按指数差换算并取整，再除以本榜权重总和。这里的倍数是本站的选择。</p>
    <p class="muted">通用能力不能保证模型在本题上判断准确。开放权重模型参考原版指数，量化版表现可能有差异。${astra?'Astra '+esc(astra.note):''}${proxy.map(m=>'<br>* '+esc(m.reference.split(' Instruct')[0])+' · '+esc(m.note)).join('')}</p>
    <div class="actions"><a href="${esc(methodology)}" target="_blank" rel="noopener">指数方法 ↗</a>${action('weights','调整权重','sliders','primary')}</div>`)
}
function rules(){
  modal('评分规则',`<h3>先提名，再合榜</h3><p>每个模型只看题目与标准，自主选出 ${board.limit} 项并逐项打分。核对资格和重复提名后，将各份完整名单中的同一对象合并。本榜共收到 ${rows.length} 个不同提名。</p>
    <p>${esc(board.criteria)}</p><h3>综合分怎么算？</h3>
    <p>将每项原始分乘以对应模型的权重，求和后除以所有模型的权重之和。未提名计 0 分，表中以“—”显示。默认采用 <button data-act="models" class="link">能力加权</button>，可切换为等权或自定义。</p>
    <p>例如两位评委权重分别是 2 和 1，若只有第一位评委提名并打出 90 分，综合分为 (90 × 2 + 0 × 1) ÷ 3 = 60。</p>
    <p>综合排名按未舍入的得分降序排列，显示一位小数。同分先看有权重的评委提名数，再按名称排序。模型原榜按原始分排序，同分保留提名先后。</p>
    <p>加权对比展示从对照组切换到默认能力加权的名次变化。对照组可选全部等权，或将一位评委权重设为零，其余评委保持默认比例。所有提名均保留，失去全部支持的提名得零分。</p>
    <h3>本榜参评版本</h3>${votes.map(v=>`<p class="version">${model(v.model)}<small>${esc(v.model.variant)}</small></p>`).join('')}
    <p class="muted">模型输出可能有偏见和事实错误。封面与人像为 AI 绘制的示意图。</p>
    <div class="actions"><a href="${repo}/blob/main/SOURCES.md" target="_blank" rel="noopener">生成记录 ↗</a>${action('models','查看模型能力','bars','primary')}</div>`)
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button')
  const act=btn?.dataset.act
  if(e.target===dialog) return dialog.close()
  if(btn?.dataset.go) return go(btn.dataset.go)
  if(btn?.dataset.column!=null){dialog.close();return changeMode(Number(btn.dataset.column))}
  const row=e.target.closest('[data-row]')
  if(row) return detail((mode===COMPARE?standard:rows)[Number(row.dataset.row)])
  if(!act)return
  if(!board && act!=='retry')return
  switch(act){
    case 'prev': case 'next':return go(catalog[(catalog.findIndex(c=>c.id===board.id)+(act==='prev'?-1:1)+catalog.length)%catalog.length].id)
    case 'retry':return loadBoard()
    case 'all':all=!all;showTable();if(!all)$('.tools').scrollIntoView();return
    case 'total':return changeMode(SUMMARY)
    case 'compare':return changeMode(COMPARE)
    case 'individual':return changeMode(0)
    case 'clear':query='';$('input[type=search]').value='';return showTable()
    case 'boards':return boards()
    case 'menu':return modal('AI 排榜',`<div class="menu">${action('boards','全部榜单')}${action('rules','评分规则')}${action('models','模型能力')}<a class="btn" href="${repo}">GitHub ↗</a></div>`)
    case 'close':return dialog.close()
    case 'weights':return weighting()
    case 'equal':return setPreset(votes.map(()=>50))
    case 'ability':return setPreset(data.weights)
    case 'models':return modelInfo()
    case 'apply':return applyWeights([...dialog.querySelectorAll('input')].map(el=>Number(el.value)))
    case 'reset':return applyWeights(data.weights.slice())
    case 'share':return copy(location.hash?location.href:location.href+'#'+board.id)
    case 'rules':return rules()
    case 'download':return downloadData()
  }
})
dialog.addEventListener('close',()=>dialog.oninput=null)
window.addEventListener('hashchange',loadBoard)
loadBoard()
