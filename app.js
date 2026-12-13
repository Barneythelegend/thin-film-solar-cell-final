(() => {
  'use strict';
  const BANK=window.EXAM_BANK;
  if(!BANK || !Array.isArray(BANK.questions)) throw new Error('題庫資料載入失敗：questions-data.js');
  const QUESTIONS=BANK.questions, CHAPTERS=BANK.chapters, lookup=Object.fromEntries(QUESTIONS.map(q=>[q.id,q]));
  const STORAGE='thin-film-solar-cell-final-v1';
  const clean={view:'practice',chapter:0,type:'all',difficulty:'all',query:'',index:0,checked:{},answers:{},drafts:{},records:{},wrong:[],bookmarks:[],exam:null,examScope:'all'};
  let loaded={};try{loaded=JSON.parse(localStorage.getItem(STORAGE)||'{}')||{}}catch(e){}
  const st={...clean,...loaded};st.checked=st.checked||{};st.answers=st.answers||{};st.drafts=st.drafts||{};st.records=st.records||{};st.wrong=Array.isArray(st.wrong)?st.wrong:[];st.bookmarks=Array.isArray(st.bookmarks)?st.bookmarks:[];
  if(!['practice','exam','wrong','notes','progress'].includes(st.view))st.view='practice';
  const main=document.getElementById('main');const modalRoot=document.getElementById('dialogRoot');let pdfUrl=null,toastTimer;
  const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  const shuffle=a=>{let ar=[...a];for(let i=ar.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[ar[i],ar[j]]=[ar[j],ar[i]]}return ar};
  const save=()=>{try{localStorage.setItem(STORAGE,JSON.stringify(st))}catch(e){}};
  const prettyType={mc:'選擇題',short:'英文簡答',calc:'計算題'};
  const points={mc:8,short:10,calc:14};
  const difficultyNames={1:'基礎',2:'中等',3:'進階'};
  const qs=(id)=>document.getElementById(id);
  const el=(type,cls,content)=>`<${type} class="${cls}">${content}</${type}>`;
  function toast(s){const n=qs('toast');n.textContent=s;n.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.classList.remove('show'),2700)}
  function stats(){let records=Object.values(st.records),attempted=records.length,correct=records.filter(x=>x.status==='correct').length;return{attempted,correct,rate:attempted?Math.round(correct/attempted*100):0,wrong:st.wrong.length,bookmarks:st.bookmarks.length}}
  function getPool(view=st.view){let arr=QUESTIONS.filter(q=> (!st.chapter||q.chapter===st.chapter)&& (st.type==='all'||q.type===st.type) && (st.difficulty==='all'||q.difficulty===Number(st.difficulty)) );if(view==='wrong')arr=arr.filter(q=>st.wrong.includes(q.id));let query=st.query.trim().toLowerCase();if(query)arr=arr.filter(q=>(q.question+' '+q.explain+' '+q.source+' '+CHAPTERS[q.chapter-1]).toLowerCase().includes(query));return arr}
  function renderNav(){document.querySelectorAll('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.view===st.view));qs('navCount').textContent=QUESTIONS.length;qs('wrongCount').textContent=st.wrong.length;qs('chapterNav').innerHTML=CHAPTERS.map((c,i)=>{let n=QUESTIONS.filter(q=>q.chapter===i+1).length;return `<button class="chapter-btn ${st.chapter===i+1?'on':''}" data-chapter="${i+1}" title="${esc(c)}"><span class="number">${String(i+1).padStart(2,'0')}</span><span>${esc(c)}</span><small>${n}</small></button>`}).join('')}
  function header(kicker,title,sub){return `<div class="eyebrow">${kicker}</div><h1 class="headline">${title}</h1><p class="subheading">${sub}</p>`}
  function statBar(){let a=stats();return `<div class="statstrip"><div class="statbox"><div class="num">${QUESTIONS.length}</div><div class="meta">題目總數 / Questions</div></div><div class="statbox"><div class="num">${a.attempted}<span> / ${QUESTIONS.length}</span></div><div class="meta">已練習題數</div></div><div class="statbox"><div class="num">${a.rate}<span>%</span></div><div class="meta">最近一次答題正確率</div></div><div class="statbox"><div class="num">${a.wrong}</div><div class="meta">待重練錯題</div></div></div>`}
  function sourceLabel(q){return `<button class="source-link" data-action="source" data-id="${q.id}">📖 ${esc(q.file)} · PDF p.${esc(q.source)} ↗</button>`}
  function controlFilters(){return `<div class="panel side-panel"><h3>篩選練習範圍</h3><div class="filters">
    <div><label class="filter-label" for="fchapter">CHAPTER / 章節</label><select class="filter-select" id="fchapter"><option value="0">全部 8 個主題</option>${CHAPTERS.map((c,i)=>`<option value="${i+1}" ${st.chapter===i+1?'selected':''}>${String(i+1).padStart(2,'0')} · ${esc(c)}</option>`).join('')}</select></div>
    <div hidden><select id="ftype"><option value="all">全部</option></select></div>
    <div><label class="filter-label" for="fdiff">DIFFICULTY / 難度</label><select class="filter-select" id="fdiff"><option value="all">全部難度</option>${[1,2,3].map(n=>`<option value="${n}" ${String(st.difficulty)===String(n)?'selected':''}>${difficultyNames[n]}</option>`).join('')}</select></div>
    <form id="searchForm"><label class="filter-label" for="searchInput">SEARCH / 題目搜尋</label><input class="search-input" id="searchInput" placeholder="如 photon, Auger, PCE" value="${esc(st.query)}"><button class="button-secondary button-sm" style="width:100%;margin-top:8px" type="submit">搜尋題目</button></form>
    <button class="button-quiet button-sm" data-action="clearFilters">清除所有篩選 ↺</button>
  </div><div class="thin-sep"></div><h3>學習方法</h3><div class="hint">先選答案，再按「確認」。全部為四選一。所有解釋附講義 PDF 頁碼。</div></div>`}
  function bookButton(id){return `<button class="button-secondary button-sm" data-action="bookmark" data-id="${esc(id)}">${st.bookmarks.includes(id)?"★ 已收藏":"☆ 收藏題目"}</button>`}
  function innerQuestion(q,opts={}){
    const mode=opts.exam?'exam':'practice',result=opts.exam?Boolean(st.exam?.submitted):Boolean(st.checked[q.id]);
    const answer=opts.exam?(st.exam?.answers[q.id]??''):(q.type==='short'?(st.drafts[q.id]??''):(st.answers[q.id]??''));
    const choice=q.type==='mc'?Number(answer):-1;
    let status='';let isright=false;
    if(q.type==='mc'&&result){isright=String(answer)!==''&&choice===q.answer;status=isright?'right':'wrong'}
    if(q.type==='calc'&&result){let v=parseFloat(String(answer).trim());isright=Number.isFinite(v)&&Math.abs(v-q.answer)<=q.tolerance;status=isright?'right':'wrong'}
    if(q.type==='short'&&result){status='manual'}
    let form='';
    if(q.type==='mc'){form=`<div class="option-list" role="group" aria-label="選擇答案">${q.options.map((o,i)=>{let cls=(answer!==''&&i===choice?' selected':'')+(result&&i===q.answer?' correct':'')+(result&&i===choice&&choice!==q.answer?' wrong':'');return `<button class="option${cls}" data-action="choose" data-id="${q.id}" data-val="${i}" ${result?'disabled':''} aria-pressed="${answer!==''&&i===choice}"><span class="letter">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`}).join('')}</div>`}
    if(q.type==='short')form=`<label class="mini-label" for="w-${q.id}">WRITE IN ENGLISH · 用英文作答</label><textarea id="w-${q.id}" class="answer-input" data-write="${q.id}" ${result?'readonly':''} placeholder="Write your answer in 2–4 short English sentences...">${esc(answer)}</textarea><div class="hint" style="margin-top:7px">建議寫 2–4 句、短而精準。點「對照標準答案」即可看英文稿與中文講解。</div>`;
    if(q.type==='calc')form=`<label class="mini-label" for="n-${q.id}">ENTER THE NUMERICAL ANSWER</label><div class="numeric-row" style="margin-top:9px"><input class="numeric-input" id="n-${q.id}" data-numeric="${q.id}" inputmode="decimal" type="text" placeholder="例如 17.72" value="${esc(answer)}" ${result?'readonly':''}><span class="unit">${esc(q.unit)}</span></div><div class="hint" style="margin-top:8px">請輸入數字；系統容許合理的四捨五入誤差。</div>`;
    let bottom='';
    if(!result){bottom=`<button class="button-primary" data-action="${opts.exam?'nextExam':'check'}" data-id="${q.id}">${opts.exam?'儲存答案並下一題 →':q.type==='short'?'對照標準答案':'確認答案 · Check'}</button>`}
    else if(opts.exam&&st.exam.submitted){bottom=`<span class="pill ${status==='right'?'green':status==='wrong'?'red':'gold'}">${status==='right'?'答對了':status==='wrong'?'本題未答對':'請自行評分英文作答'}</span>`}
    else bottom=`<button class="button-secondary" data-action="retry" data-id="${q.id}">↺ 再試一次</button>`;
    return `<div class="flex-between"><span class="mini-label">${opts.exam?'EXAM QUESTION':'QUESTION BANK'} · ${q.id}</span><span class="pill ${q.type==='short'?'gold':''}">${prettyType[q.type]} · ${difficultyNames[q.difficulty]}</span></div><h2 class="q-text" lang="en">${esc(q.question)}</h2>${form}<div class="q-actions"><div class="right-actions">${bottom}</div>${!opts.exam?bookButton(q.id):''}</div>${result?explanation(q,answer,{exam:opts.exam,right:isright}):''}<div class="q-footer"><div class="refrow">${sourceLabel(q)}</div><span class="mini-muted">${esc(CHAPTERS[q.chapter-1])}</span></div>`;
  }
  function explanation(q,answer,flags={}){
    let banner='';
    if(q.type==='mc')banner=`<div class="grade-banner ${flags.right?'ok':'bad'}"><span>${flags.right?'✓ 正確！':'✕ 答案不正確'}</span><span>正確答案：${'ABCD'[q.answer]}. ${esc(q.options[q.answer])}</span></div>`;
    if(q.type==='calc')banner=`<div class="grade-banner ${flags.right?'ok':'bad'}"><span>${flags.right?'✓ 計算正確！':'✕ 請檢查計算步驟'}</span><span>標準答案：${formatNumber(q.answer)} ${esc(q.unit)}（容許誤差 ±${q.tolerance}）</span></div>`;
    if(q.type==='short'){
      const words=(q.keywords||[]);let norm=String(answer).toLowerCase();let hits=words.filter(w=>norm.includes(w.toLowerCase()));
      banner=`<div class="grade-banner info">✎ 英文手寫題不採用假精準的自動評分。下方提供標準答案、中文詳解與關鍵詞提醒；請自行對照。</div><div class="mini-label">KEYWORDS FOUND · ${hits.length}/${words.length}（僅供參考）</div><div class="keywords">${words.map(w=>`<span class="keyword ${norm.includes(w.toLowerCase())?'hit':''}">${esc(w)}</span>`).join('')}</div>`;
    }
    return `<section class="explanation" aria-label="答案與解析"><div class="explanation-head"><strong>ANSWER & EXPLANATION · 對答案 / 詳解</strong><span class="pill ${flags.right?'green':'gray'}">${q.type==='short'?'對照答案':'已批改'}</span></div><div class="explanation-body">${banner}<div class="mini-label" style="margin:15px 0 8px">${q.type==='short'?'ENGLISH MODEL ANSWER · 英文手寫標準答案':q.type==='calc'?'STEP-BY-STEP SOLUTION · 計算過程':'CORRECT ANSWER'}</div><div class="model-block" lang="en">${esc(q.model)}</div><div class="mini-label" style="margin:18px 0 5px">中文詳解</div><p>${esc(q.explain)}</p>${q.type==='short'?`<div class="flex-between" style="margin-top:18px"><div class="right-actions"><button class="button-primary button-sm" data-action="selfCorrect" data-id="${q.id}">✓ 我寫對了</button><button class="button-secondary button-sm" data-action="selfWrong" data-id="${q.id}">↺ 加入錯題</button></div><button class="button-quiet button-sm" data-action="copy" data-id="${q.id}">複製英文稿</button></div>${st.records[q.id]?`<p class="mini-muted">本題目前評估：${st.records[q.id].status==='correct'?'已掌握':'需要重練'}</p>`:''}`:''}</div></section>`;
  }
  function formatNumber(n){return Number(n.toFixed(4)).toLocaleString('en-US',{maximumFractionDigits:4})}
  function renderPractice(){let pool=getPool();let s=stats();let title=st.view==='wrong'?'錯題重練 <em>Retry.</em>':'薄膜太陽能電池 <em>Exam Lab.</em>';let subtitle=st.view==='wrong'?'把之前答錯或自評不熟悉的題目重新做一遍；做對後會自動移出錯題清單。':'三份講義共 176 頁；英文四選一，附中文詳解及講義頁碼。';
    let top=header('QUESTION COLLECTION · 2026',title,subtitle)+(st.view==='practice'?statBar():'');
    if(pool.length===0)return top+`<div class="main-grid"><div>${emptyState(st.view==='wrong'?'目前沒有待重練的錯題！':'目前沒有符合篩選的題目。')}</div>${controlFilters()}</div>`;
    st.index=Math.min(Math.max(0,st.index),pool.length-1);let q=pool[st.index];let prev=st.index>0,next=st.index<pool.length-1;
    return top+`<div class="main-grid"><div><div class="navigator"><span class="question-index">第 <strong>${st.index+1}</strong> / ${pool.length} 題 <span class="mini-muted">· ${st.view==='wrong'?'錯題模式':'自由練習'}</span></span><div class="arrows"><input id="jumpQuestion" aria-label="跳至題號" type="number" min="1" max="${pool.length}" value="${st.index+1}" style="width:65px"/><button class="button-secondary button-sm" data-action="goto">跳題</button><button class="little-square" data-action="prev" ${prev?'':'disabled'} aria-label="上一題">←</button><button class="little-square" data-action="next" ${next?'':'disabled'} aria-label="下一題">→</button></div></div><div class="panel question-panel">${innerQuestion(q)}<div class="q-actions"><button class="button-secondary" data-action="prev" ${prev?'':'disabled'}>← 上一題</button><button class="button-primary" data-action="next" ${next?'':'disabled'}>下一題 →</button></div></div><div class="focus-box"><span class="kbd">←</span><span class="kbd">→</span> 切換題目 <span class="kbd">1–4</span> 選擇選項 <span class="kbd">Enter</span> 確認答案</div></div>${controlFilters()}</div>`;
  }
  function emptyState(msg){return `<div class="empty"><div class="symbol">☀</div><h3>${esc(msg)}</h3><p>你可以重新調整題型、章節或搜尋文字，或繼續挑戰其他主題。</p><button class="button-primary" data-action="clearFilters">重設篩選條件</button></div>`}
  function renderExam(){
    let top=header('EXAM SIMULATOR','期末考 <em>Simulation.</em>','全四選一，隨機抽題，交卷後提供詳解。');
    if(!st.exam)return top+`<div class="exam-setup"><h2>開始模擬考</h2><p>隨機抽 30 題四選一；章節題數不足時抽該章全部。交卷後統一批改。</p><div class="select-row"><label class="radio-card"><input type="radio" name="examScope" value="all" ${st.examScope==='all'?'checked':''}> 全範圍</label><label class="radio-card"><input type="radio" name="examScope" value="chapter" ${st.examScope==='chapter'?'checked':''} ${st.chapter?'':'disabled'}> 目前章節</label></div><button class="button-primary" data-action="startExam">開始作答 →</button></div>`;
    const ex=st.exam;let q=lookup[ex.ids[ex.index]];
    const chosen=ex.ids.filter(id=>String(ex.answers[id]??'').trim()!=='').length;
    let titlePart=`<div class="navigator"><div class="question-index">模擬考第 <strong>${ex.index+1} / ${ex.ids.length}</strong> 題 <span class="mini-muted">· 已作答 ${chosen} 題</span></div><div class="arrows"><button class="little-square" data-action="examPrev" ${ex.index>0?'':'disabled'}>←</button><button class="little-square" data-action="examNext" ${ex.index<ex.ids.length-1?'':'disabled'}>→</button></div></div>`;
    let examPanel=`<div class="panel question-panel">${innerQuestion(q,{exam:true})}</div>`;
    let map=`<div class="panel side-panel"><h3>${ex.submitted?'閱卷導航':'答題導航'}</h3><div class="exam-map">${ex.ids.map((id,i)=>{let v=ex.answers[id];let tag=String(v??'').trim()!==''?'answered':'';if(ex.submitted&&lookup[id].type!=='short'){let qq=lookup[id];let good=qq.type==='mc'?String(v)!==''&&Number(v)===qq.answer:Number.isFinite(parseFloat(v))&&Math.abs(parseFloat(v)-qq.answer)<=qq.tolerance;tag=good?'right':'wrong'}return `<button class="exam-dot ${tag} ${i===ex.index?'current':''}" data-action="examGoto" data-index="${i}">${i+1}</button>`}).join('')}</div><div class="mini-feedback">${ex.submitted?'綠色＝正確，紅色＝錯誤。':'所有題目都可以來回修改，交卷前不顯示答案。'}</div>${ex.submitted?'<button class="button-secondary" style="width:100%;margin-top:14px" data-action="newExam">重新出一份考卷 ↻</button>':`<button class="button-primary" style="width:100%;margin-top:14px" data-action="submitExam">交卷、對答案 ✓</button>`}</div>`;
    let result=ex.submitted?examResult(ex):'';
    return top+result+`<div class="exam-layout"><div>${titlePart}${examPanel}</div>${map}</div>`;
  }
  function examResult(ex){let n=ex.ids.filter(id=>String(ex.answers[id]??'')!==''&&Number(ex.answers[id])===lookup[id].answer).length;return `<div class="panel" style="padding:24px;margin-bottom:20px"><div class="eyebrow">EXAM RESULTS</div><div class="grade-score">${Math.round(n/ex.ids.length*100)}<small> / 100</small></div><p>答對 ${n} / ${ex.ids.length} 題；錯題已加入重練清單。</p></div>`}
  function renderNotes(){return header('STUDY GUIDE','期末考 <em>Study Notes.</em>','依講義 PDF 頁序整理；星等為複習優先度，非正式出題機率。')+`<div class="top-actions"><button class="button-primary" data-action="print">列印／存成 PDF</button><a class="button-secondary" href="study-notes.md" download>下載 Markdown 筆記</a></div>`+BANK.notes.filter(n=>!st.chapter||n.chapter===st.chapter).map(n=>`<div class="panel" style="padding:20px;margin:12px 0"><div class="eyebrow">${esc(n.file)} · PDF p.${esc(n.pages)}</div><h2>${esc(n.title)}</h2><p style="line-height:1.9">${esc(n.body)}</p></div>`).join('')}
  function renderProgress(){let s=stats();let per=CHAPTERS.map((c,i)=>{let arr=QUESTIONS.filter(q=>q.chapter===i+1);let attempts=arr.filter(q=>st.records[q.id]);let right=attempts.filter(q=>st.records[q.id].status==='correct');return{c,n:arr.length,attempted:attempts.length,correct:right.length,rate:attempts.length?Math.round(right.length/attempts.length*100):0}});
   return header('LEARNING ANALYTICS','你的學習 <em>Progress.</em>','正確率統計以每題最近一次評分為準；練習紀錄只儲存在目前裝置的瀏覽器。')+statBar()+`<div class="panel" style="padding:20px;overflow:auto"><h2 style="margin:0 0 12px;font-size:16px">章節掌握狀況</h2><table class="progress-table"><thead><tr><th>主題</th><th>已練 / 總題</th><th>答對</th><th>當前正確率</th></tr></thead><tbody>${per.map((a,i)=>`<tr><td><button class="source-link" data-action="jumpChapter" data-chapter="${i+1}">${esc(a.c)}</button></td><td>${a.attempted} / ${a.n}</td><td>${a.correct}</td><td>${a.rate}%</td></tr>`).join('')}</tbody></table></div><div class="insight" style="margin:17px 0"><div class="insight-card"><strong>重練你的錯題</strong><p>已累積 ${s.wrong} 題待重練。答對後會從錯題清單移出，適合考前針對弱點複習。</p><button class="button-secondary button-sm" data-action="jumpWrong">前往錯題庫 →</button></div><div class="insight-card"><strong>保留與轉移進度</strong><p>資料不會上傳到 GitHub；你可以匯出 JSON，在別的瀏覽器匯入繼續使用。</p><div class="right-actions"><button class="button-secondary button-sm" data-action="export">匯出進度</button><button class="button-secondary button-sm" data-action="import">匯入進度</button></div></div></div><div class="right-actions" style="margin:25px 0"><button class="button-quiet button-sm danger" data-action="clearProgress">清除本裝置所有練習紀錄</button></div>`}
  function render(){renderNav();switch(st.view){case'practice':case'wrong':main.innerHTML=renderPractice();break;case'exam':main.innerHTML=renderExam();break;case'notes':main.innerHTML=renderNotes();break;case'progress':main.innerHTML=renderProgress();break;}save();}
  function navigate(v){st.view=v;st.index=0;if(v==='practice'){st.chapter=0;st.type='all';st.difficulty='all';st.query='';}qs('sidebar').classList.remove('mobile-show');let overlay=qs('mobileOverlay');if(overlay)overlay.remove();render();window.scrollTo({top:0,behavior:'instant'})}
  function setRecord(id,ok,answer,manual=false){let old=st.records[id]||{};st.records[id]={...old,status:ok?'correct':'wrong',time:new Date().toISOString(),answer:String(answer??''),manual,attempts:(old.attempts||0)+1};st.wrong=st.wrong.filter(x=>x!==id);if(!ok)st.wrong.push(id)}
  function practiceCheck(id){let q=lookup[id],a=q.type==='short'?(st.drafts[id]||''):st.answers[id];if(q.type==='mc' && String(a??'')===''){toast('請先選擇一個答案。');return}if(q.type==='calc'&&(!String(a??'').trim()||!Number.isFinite(parseFloat(a)))){toast('請先輸入數字答案。');return}st.checked[id]=true;if(q.type==='mc')setRecord(id,Number(a)===q.answer,a);if(q.type==='calc')setRecord(id,Math.abs(parseFloat(a)-q.answer)<=q.tolerance,a);render()}
  function choice(id,v){if(st.view==='exam'){if(st.exam?.submitted)return;st.exam.answers[id]=String(v)}else{if(st.checked[id])return;st.answers[id]=String(v)}render()}
  function examStart(){let pool=st.examScope==='chapter'&&st.chapter?QUESTIONS.filter(q=>q.chapter===st.chapter):QUESTIONS;let ids=shuffle(pool).slice(0,30).map(q=>q.id);st.exam={ids,index:0,answers:{},submitted:false,manualCorrect:{}};render()}
  function examSubmit(){if(!st.exam||st.exam.submitted)return;const unanswered=st.exam.ids.filter(id=>String(st.exam.answers[id]??'').trim()==='').length;if(unanswered&&!confirm(`還有 ${unanswered} 題未作答。確定交卷並顯示答案？`))return;if(!unanswered&&!confirm('確定交卷嗎？交卷後就不能修改答案。'))return;st.exam.submitted=true;for(let id of st.exam.ids){const q=lookup[id],a=st.exam.answers[id];if(q.type==='short')continue;let right=q.type==='mc'?String(a??'')!==''&&Number(a)===q.answer: Number.isFinite(parseFloat(a))&&Math.abs(parseFloat(a)-q.answer)<=q.tolerance;setRecord(id,right,a)}render();window.scrollTo({top:0,behavior:'instant'});toast('交卷完成！選擇題已批改。')}
  function selfAssess(id,ok){let q=lookup[id],a=st.view==='exam'?(st.exam.answers[id]||''):(st.drafts[id]||'');setRecord(id,ok,a,true);if(st.view==='exam'&&st.exam?.submitted){st.exam.manualCorrect??={};st.exam.manualCorrect[id]=ok}else if(st.view!=='exam'){st.checked[id]=true}render();toast(ok?'已標記為掌握題目':'已加入錯題清單')}
  function copy(s){if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(s).then(()=>toast('已複製到剪貼簿')).catch(()=>fallbackCopy(s))}else fallbackCopy(s)}
  function fallbackCopy(s){const a=document.createElement('textarea');a.value=s;a.style.position='fixed';a.style.opacity='0';document.body.append(a);a.select();try{document.execCommand('copy');toast('已複製到剪貼簿')}catch(e){toast('複製失敗：請手動選取文字')}a.remove()}
  function showModal(type,q){modalRoot.innerHTML=`<div class="modal-backdrop" data-modal-close="1"><div class="modal" role="dialog" aria-modal="true"><div class="modal-head"><h2>${type==='pdf'?'講義索引':'使用說明'}</h2><button class="close-modal" data-modal-close="1">×</button></div>${type==='pdf'?`<p>${q?esc(q.file)+' · PDF p.'+esc(q.source):'三份講義：Solar Cell-Review (53 頁)、Week 8 – PolySi (46 頁)、Emerging Solar Cells (77 頁)。'}</p><p>頁碼為 PDF 頁序。請開啟自己持有的對應講義；網站不附教授原始 PDF。</p>`:'<p>選章節後作答，按確認答案查看中文詳解。← → 換題、1–4 選項、Enter 確認。模擬考交卷後批改；錯題可重練。進度保存在本機。</p>'}</div></div>`}
  function download(name,body,type='application/json'){const a=document.createElement('a');const url=URL.createObjectURL(new Blob([body],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  function importProgress(){let input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{try{let data=JSON.parse(await input.files[0].text());if(data._format!=='thin-film-solar-cell-final-v1')throw new Error('匯入檔格式不符');if(!confirm('要以匯入紀錄取代目前本機進度嗎？'))return;Object.assign(st,data.state||{});st.view='progress';st.exam=null;render();toast('已匯入學習進度')}catch(e){toast('匯入失敗：'+e.message)}};input.click()}
  function action(a,e){let id=e?.dataset?.id;let q=id?lookup[id]:null;switch(a){
    case'choose':choice(id,Number(e.dataset.val));break;
    case'check':practiceCheck(id);break;
    case'retry':st.checked[id]=false;delete st.answers[id];delete st.drafts[id];render();break;
    case'bookmark':st.bookmarks=st.bookmarks.includes(id)?st.bookmarks.filter(x=>x!==id):[...st.bookmarks,id];render();toast(st.bookmarks.includes(id)?'已收藏題目':'已取消收藏');break;
    case'goto':st.index=Math.max(0,Math.min(getPool().length-1,(Number(qs('jumpQuestion').value)||1)-1));render();break;
    case'next':st.index++;render();window.scrollTo({top:0,behavior:'instant'});break;
    case'prev':st.index--;render();window.scrollTo({top:0,behavior:'instant'});break;
    case'clearFilters':st.chapter=0;st.type='all';st.difficulty='all';st.query='';st.index=0;render();break;
    case'source':showModal('pdf',q);break;
    case'openPage':if(!pdfUrl)toast('請先在視窗中選取你的講義 PDF');else window.open(pdfUrl+'#page='+Number(e.dataset.page),'_blank','noopener');break;
    case'copy':copy(q.model);break;
    case'selfCorrect':selfAssess(id,true);break;
    case'selfWrong':selfAssess(id,false);break;
    case'newExam':if(confirm('確定開始新考卷？目前考卷結果會被取代。')){st.exam=null;render()}break;
    case'startExam':examStart();break;
    case'submitExam':examSubmit();break;
    case'nextExam':if(st.exam&&st.exam.index<st.exam.ids.length-1){st.exam.index++;render();window.scrollTo({top:0,behavior:'instant'})}else toast('已到最後一題，請點「交卷、對答案」。');break;
    case'examNext':st.exam.index++;render();break;
    case'examPrev':st.exam.index--;render();break;
    case'examGoto':st.exam.index=Number(e.dataset.index);render();break;
    case'jumpChapter':navigate('practice');st.chapter=Number(e.dataset.chapter);render();break;
    case'jumpWrong':st.chapter=0;st.type='all';st.query='';navigate('wrong');break;
    case'print':window.print();break;
    case'copyAllNotes':copy(QUESTIONS.filter(q=>q.type==='short'&&(!st.chapter||q.chapter===st.chapter)).map(q=>`${q.id} — ${q.question}\n${q.model}\n講義：${q.source}\n`).join('\n'));break;
    case'notesAll':{let notes=[...document.querySelectorAll('.note')];let open=notes.every(x=>x.open);notes.forEach(x=>x.open=!open)}break;
    case'export':download('solar-cell-progress.json',JSON.stringify({_format:'thin-film-solar-cell-final-v1',exported:new Date().toISOString(),state:st},null,2));toast('已匯出 JSON 進度檔');break;
    case'import':importProgress();break;
    case'clearProgress':if(confirm('確定永久清除本瀏覽器的全部題目紀錄嗎？此動作不可復原，建議先匯出。')){st.checked={};st.answers={};st.drafts={};st.records={};st.wrong=[];st.bookmarks=[];st.exam=null;render();toast('已清空本機進度')}break;
  }}
  main.addEventListener('click',e=>{let b=e.target.closest('[data-action]');if(!b)return;action(b.dataset.action,b)});
  main.addEventListener('input',e=>{if(e.target.dataset.write){let id=e.target.dataset.write;if(st.view==='exam'&&st.exam&&!st.exam.submitted)st.exam.answers[id]=e.target.value;else st.drafts[id]=e.target.value;save()}if(e.target.dataset.numeric){let id=e.target.dataset.numeric;if(st.view==='exam'&&st.exam&&!st.exam.submitted)st.exam.answers[id]=e.target.value;else st.answers[id]=e.target.value;save()}});
  main.addEventListener('change',e=>{if(e.target.id==='fchapter'){st.chapter=Number(e.target.value);st.index=0;render()}if(e.target.id==='ftype'){st.type=e.target.value;st.index=0;render()}if(e.target.id==='fdiff'){st.difficulty=e.target.value;st.index=0;render()}if(e.target.name==='examScope'){st.examScope=e.target.value;save()}});
  main.addEventListener('submit',e=>{if(e.target.id==='searchForm'){e.preventDefault();st.query=qs('searchInput').value;st.index=0;render()}});
  document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.view)));
  qs('chapterNav').addEventListener('click',e=>{let b=e.target.closest('[data-chapter]');if(!b)return;st.chapter=st.chapter===Number(b.dataset.chapter)?0:Number(b.dataset.chapter);st.index=0;if(st.view==='exam'&&st.exam)return navigate('practice');render();if(innerWidth<850){qs('sidebar').classList.remove('mobile-show');qs('mobileOverlay')?.remove()}});
  qs('allChapters').addEventListener('click',()=>{st.chapter=0;st.index=0;render()});
  qs('openPdfModal').addEventListener('click',()=>showModal('pdf'));
  qs('helpBtn').addEventListener('click',()=>showModal('help'));
  qs('mobileMenu').addEventListener('click',()=>{let s=qs('sidebar');s.classList.toggle('mobile-show');if(s.classList.contains('mobile-show')){let ov=document.createElement('div');ov.className='mobile-overlay';ov.id='mobileOverlay';ov.addEventListener('click',()=>{s.classList.remove('mobile-show');ov.remove()});document.body.append(ov)}else qs('mobileOverlay')?.remove()});
  modalRoot.addEventListener('click',e=>{if(e.target.dataset.modalClose){modalRoot.innerHTML=''}});
  modalRoot.addEventListener('change',e=>{if(e.target.id==='pdfPicker'){let f=e.target.files?.[0];if(!f)return;if(f.type!=='application/pdf'&&!/\.pdf$/i.test(f.name)){toast('請選擇 PDF 檔案');return}if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=URL.createObjectURL(f);qs('pdfPicked').textContent='已選擇：'+f.name+'（僅在本機使用）';toast('PDF 已載入，可直接跳頁')}});
  window.addEventListener('keydown',e=>{if(e.key==='Escape'){modalRoot.innerHTML='';return}if(modalRoot.innerHTML)return;if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)||e.altKey||e.ctrlKey||e.metaKey)return;if(!['practice','wrong'].includes(st.view))return;let pool=getPool(),q=pool[st.index];if(!q)return;if(e.key==='ArrowRight'){if(st.index<pool.length-1){st.index++;render()}e.preventDefault()}if(e.key==='ArrowLeft'){if(st.index>0){st.index--;render()}e.preventDefault()}if(q.type==='mc'&&/^[1-4]$/.test(e.key)&&!st.checked[q.id]){choice(q.id,Number(e.key)-1)}if(e.key==='Enter'&&!st.checked[q.id]){practiceCheck(q.id);e.preventDefault()}});
  let url=new URLSearchParams(location.search);if(url.has('chapter')){let chapter=Number(url.get('chapter'));if(chapter>=1&&chapter<=12){st.chapter=chapter;st.view='practice'}}
  render();
})();
