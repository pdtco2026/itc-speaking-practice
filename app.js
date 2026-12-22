const lessonSeeds = {};

const SITE_PASSWORD = '1227';
const GATE_KEY = 'itc-speaking-practice-unlocked';
const passwordGate = document.querySelector('#passwordGate');
if (sessionStorage.getItem(GATE_KEY) === 'yes') passwordGate.classList.add('hidden');
document.querySelector('#passwordForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = document.querySelector('#sitePassword');
  if (input.value === SITE_PASSWORD) {
    sessionStorage.setItem(GATE_KEY, 'yes');
    passwordGate.classList.add('hidden');
    document.querySelector('#passwordError').textContent = '';
  } else {
    document.querySelector('#passwordError').textContent = '비밀번호가 맞지 않습니다.';
    input.select();
  }
});

const STORE_KEY = 'itc-speaking-practice-v1';
const $ = (selector) => document.querySelector(selector);
const content = $('#content');
const levelSelect = $('#levelSelect');
const importLevel = $('#importLevel');
const importDialog = $('#importDialog');
const infoDialog = $('#infoDialog');
let store = readStore();
let currentLevel = 1;
let currentLesson = 1;
let currentView = 'speaking';
let toastTimer;
let recognition = null;

function readStore() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    return { lessons: parsed.lessons || {}, saved: parsed.saved || [], progress: parsed.progress || {} };
  } catch { return { lessons: {}, saved: [], progress: {} }; }
}
function persist() { localStorage.setItem(STORE_KEY, JSON.stringify(store)); updateSavedCount(); }
function lessonKey(level, lesson) { return `L${level}-${lesson}`; }
function activeLesson() { return store.lessons[lessonKey(currentLevel,currentLesson)] || lessonSeeds[lessonKey(currentLevel,currentLesson)] || null; }
function fillLevels(select) {
  select.innerHTML = Array.from({length:12},(_,i)=>`<option value="${i+1}">Level ${String(i+1).padStart(2,'0')}</option>`).join('');
}
fillLevels(levelSelect); fillLevels(importLevel);
levelSelect.value = '1'; importLevel.value = '1'; $('#lessonInput').value = '1'; $('#importLesson').value = '1';
function updateLessonOptions() {
  const known=new Set();
  Object.values(lessonSeeds).filter(l=>Number(l.level)===Number(levelSelect.value)).forEach(l=>known.add(Number(l.lesson)));
  Object.values(store.lessons).filter(l=>Number(l.level)===Number(levelSelect.value)).forEach(l=>known.add(Number(l.lesson)));
  $('#lessonOptions').innerHTML=[...known].sort((a,b)=>a-b).map(n=>`<option value="${n}">저장된 레슨</option>`).join('');
}
updateLessonOptions();

function updateSavedCount() {
  const count=store.saved.length;
  $('#savedCount').textContent=count; $('#savedTabCount').textContent=count;
  $('.tab[data-view="saved"] span').textContent=count;
}
function updateSource() {
  const lessonCode=String(currentLesson).padStart(2,'0');
  const url=`https://itcenglish.com/textbook/v2/?step_code=L${currentLevel}&lesson_no=${lessonCode}`;
  $('#sourceLink').href=url;
  $('#lessonStatus').textContent=`현재 레슨: L${currentLevel} · ${currentLesson}`;
}
function notify(message) {
  const el=$('#toast'); el.textContent=message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2400);
}
function safeText(s) { return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function escapeSingle(s) { return String(s).replaceAll('\\','\\\\').replaceAll("'","\\'"); }
function render() {
  const lesson=activeLesson();
  content.innerHTML='';
  const savedView=currentView==='saved';
  $('#emptyState').classList.toggle('hidden',!!lesson||savedView);
  $('#lessonTitle').classList.toggle('hidden',!lesson||savedView);
  $('#playAll').classList.toggle('hidden',savedView||!lesson);
  if(!lesson&&!savedView) {
    $('#sentenceCount').textContent='0';
    $('#wordCount').textContent='0';
    $('#expressionCount').textContent='0';
    $('#lessonTitle').textContent=`Level ${String(currentLevel).padStart(2,'0')} · Lesson ${currentLesson}`;
    $('#sectionEyebrow').textContent=`LEVEL ${String(currentLevel).padStart(2,'0')} · LESSON ${currentLesson}`;
    $('#sectionTitle').textContent=currentView==='speaking'?'말하기 문장':currentView==='words'?'단어':'표현';
    $('#emptyState').innerHTML=`이 레슨 자료는 아직 학습장에 없어요.<br><b>ITC 교재에서 열기</b>를 눌러 내용을 복사한 뒤 ＋에서 가져오세요.`;
    return;
  }
  if(savedView){
    $('#sectionEyebrow').textContent='SAVED SENTENCES';$('#sectionTitle').textContent='저장한 문장';renderSaved();return;
  }
  $('#lessonTitle').innerHTML=`${safeText(lesson.title||`Lesson ${currentLesson}`)} <span>${safeText(lesson.titleKo||'')}</span>`;
  const labels={speaking:['SPEAKING','말하기 문장'],words:['NEW WORDS','단어'],expressions:['NEW EXPRESSIONS','표현'],saved:['SAVED','저장한 문장']};
  $('#sectionEyebrow').textContent=`LESSON ${currentLesson} · ${labels[currentView][0]}`;
  $('#sectionTitle').textContent=labels[currentView][1];
  if(currentView==='speaking') renderSentences(lesson.sentences||[]);
  else if(currentView==='words') renderPairs(lesson.words||[],'word');
  else if(currentView==='expressions') renderPairs(lesson.expressions||[],'expression');
  else renderSaved();
  $('#sentenceCount').textContent=(lesson.sentences||[]).length;
  $('#wordCount').textContent=(lesson.words||[]).length;
  $('#expressionCount').textContent=(lesson.expressions||[]).length;
}
function renderSentences(items) {
  items.forEach((item,index)=>{
    const saved=store.saved.includes(item.id);
    const card=document.createElement('article'); card.className='sentence-card';
    card.innerHTML=`<div class="card-top"><span class="number-badge">${String(index+1).padStart(2,'0')}</span><div class="card-actions"><button class="round-action listen" aria-label="영어 듣기" title="영어 듣기">▶</button><button class="round-action ${saved?'saved':''}" aria-label="${saved?'저장 해제':'저장'}" title="${saved?'저장 해제':'저장'}">${saved?'✓':'♡'}</button></div></div><p class="korean">${safeText(item.ko)}</p><p class="english hidden-text">${safeText(item.en)}</p><div class="reveal-row"><button class="reveal-button">영어 문장 보기</button><button class="speak-button">🎙 내 발음 확인</button></div>`;
    const english=card.querySelector('.english');
    card.querySelector('.listen').onclick=()=>speak(item.en);
    card.querySelector('.round-action:not(.listen)').onclick=()=>toggleSaved(item);
    card.querySelector('.reveal-button').onclick=(e)=>{english.classList.toggle('hidden-text');e.currentTarget.textContent=english.classList.contains('hidden-text')?'영어 문장 보기':'영어 문장 숨기기'};
    card.querySelector('.speak-button').onclick=(e)=>checkSpeaking(item.en,e.currentTarget);
    content.append(card);
  });
}
function renderPairs(items,type) {
  items.forEach(([en,ko],index)=>{
    const card=document.createElement('article'); card.className='word-card';
    card.innerHTML=`<span class="number-badge">${String(index+1).padStart(2,'0')}</span><div class="word-main"><strong>${safeText(en)}</strong><p>${safeText(ko)}</p></div><button class="round-action listen" aria-label="듣기" title="듣기">▶</button>`;
    card.querySelector('button').onclick=()=>speak(en); content.append(card);
  });
}
function renderSaved() {
  const all=Object.values(lessonSeeds).concat(Object.values(store.lessons));
  const map=new Map(); all.forEach(l=>(l.sentences||[]).forEach(s=>map.set(s.id,s)));
  const items=store.saved.map(id=>map.get(id)).filter(Boolean);
  if(!items.length){$('#emptyState').classList.remove('hidden');$('#emptyState').innerHTML='저장한 문장이 여기에 모여요.<br>연습할 문장의 ♡를 눌러 저장하세요.';return;}
  renderSentences(items);
}
function speak(text) {
  if(!('speechSynthesis' in window)){notify('이 브라우저에서 음성 재생을 지원하지 않아요.');return;}
  speechSynthesis.cancel(); const utterance=new SpeechSynthesisUtterance(text); utterance.lang='en-US'; utterance.rate=.88; speechSynthesis.speak(utterance);
}
function toggleSaved(item) {
  const i=store.saved.indexOf(item.id); if(i>=0){store.saved.splice(i,1);notify('저장함에서 뺐어요.');}else{store.saved.push(item.id);notify('문장을 저장했어요.');}
  persist(); render();
}
function checkSpeaking(itemText,button) {
  const API=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!API){notify('음성 인식은 Chrome 또는 Edge에서 사용할 수 있어요.');return;}
  if(recognition){try{recognition.stop();}catch{} recognition=null;}
  recognition=new API(); recognition.lang='en-US'; recognition.continuous=false; recognition.interimResults=false;
  button.classList.add('recording'); button.textContent='듣고 있어요…';
  recognition.onresult=(event)=>{
    const said=event.results[0][0].transcript; const clean=s=>s.toLowerCase().replace(/[^a-z0-9']/g,' ').replace(/\s+/g,' ').trim();
    const target=clean(itemText),heard=clean(said); const score=similarity(target,heard);
    notify(`${score>=.78?'잘했어요!':'한 번 더 해봐요.'} 인식: “${said}”`);
    store.progress[itemText]={last:Date.now(),score};persist();
  };
  recognition.onerror=(e)=>notify(e.error==='not-allowed'?'마이크 사용을 허용하면 발음을 확인할 수 있어요.':'음성을 인식하지 못했어요. 다시 시도해 주세요.');
  recognition.onend=()=>{button.classList.remove('recording');button.textContent='🎙 내 발음 확인';};
  try{recognition.start();}catch{button.classList.remove('recording');button.textContent='🎙 내 발음 확인';notify('마이크를 시작하지 못했어요.');}
}
function similarity(a,b){const rows=Array(b.length+1).fill(0).map((_,i)=>[i]);for(let j=0;j<=a.length;j++)rows[0][j]=j;for(let i=1;i<=b.length;i++)for(let j=1;j<=a.length;j++)rows[i][j]=Math.min(rows[i-1][j]+1,rows[i][j-1]+1,rows[i-1][j-1]+(b[i-1]===a[j-1]?0:1));return 1-rows[b.length][a.length]/Math.max(a.length,b.length,1);}

function loadSelection() {
  currentLevel=Number(levelSelect.value);currentLesson=Math.max(1,Number($('#lessonInput').value)||1);
  currentView='speaking';document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.view==='speaking'));
  updateSource();render();
}
$('#loadLesson').onclick=loadSelection;
levelSelect.addEventListener('change',updateLessonOptions);
$('#previousLesson').onclick=()=>{if(currentLesson<=1){notify('첫 레슨입니다.');return;}$('#lessonInput').value=String(--currentLesson);loadSelection();};
$('#nextLesson').onclick=()=>{$('#lessonInput').value=String(++currentLesson);loadSelection();};
$('#lessonInput').addEventListener('keydown',e=>{if(e.key==='Enter')loadSelection();});
document.querySelectorAll('.tab').forEach(tab=>tab.onclick=()=>{currentView=tab.dataset.view;document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t===tab));render();});
$('#playAll').onclick=()=>{const items=activeLesson()?.sentences||[];if(!items.length)return;speechSynthesis.cancel();items.forEach((s,i)=>{const u=new SpeechSynthesisUtterance(s.en);u.lang='en-US';u.rate=.88;setTimeout(()=>speechSynthesis.speak(u),i*10);});};
$('#openImport').onclick=()=>{importLevel.value=String(currentLevel);$('#importLesson').value=String(currentLesson);$('#importResult').textContent='';$('#importText').value='';importDialog.showModal();};
function parsePairs(text) {
  const lines=text.split(/\r?\n/).map(s=>s.replace(/^\s*(?:[①-⑳]|\d+[.)、]?|[-•])\s*/, '').trim()).filter(Boolean);
  const out=[];
  for(let i=0;i<lines.length;i++){
    const en=lines[i].replace(/^"|"$/g,'');
    if(!/[A-Za-z]{2}/.test(en)||/[가-힣]/.test(en))continue;
    if(en.trim().split(/\s+/).length<3)continue;
    let ko='';
    for(let j=i-1;j>=Math.max(0,i-3);j--){if(/[가-힣]/.test(lines[j])){ko=lines[j];break;}if(/[A-Za-z]{2}/.test(lines[j]))break;}
    if(!ko)continue;
    const normalized=en.replace(/[“”]/g,'"').replace(/\s+/g,' ').trim();
    if(!out.some(x=>x.en===normalized))out.push({ko:ko.replace(/[“”]/g,'"'),en:normalized,id:''});
  }
  return out;
}
$('#parseImport').onclick=()=>{
  const level=Number(importLevel.value),lessonNo=Math.max(1,Number($('#importLesson').value)||1);
  const sentences=parsePairs($('#importText').value);
  if(!sentences.length){$('#importResult').textContent='영어 문장과 한국어 줄을 함께 찾지 못했어요. 말하기 문장 영역을 복사했는지 확인해 주세요.';return;}
  const key=lessonKey(level,lessonNo); const prior=store.lessons[key]||lessonSeeds[key]||{};
  sentences.forEach((s,i)=>s.id=`${key}-${i+1}`);
  store.lessons[key]={...prior,level,lesson:lessonNo,title:prior.title||`Level ${String(level).padStart(2,'0')} · Lesson ${lessonNo}`,titleKo:prior.titleKo||'',words:prior.words||[],expressions:prior.expressions||[],sentences};
  persist();currentLevel=level;currentLesson=lessonNo;levelSelect.value=String(level);$('#lessonInput').value=String(lessonNo);updateLessonOptions();updateSource();currentView='speaking';document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.view==='speaking'));render();
  $('#importResult').textContent=`저장했어요. 영어 문장 ${sentences.length}개를 찾았습니다.`;
};
$('#privacyInfo').onclick=()=>infoDialog.showModal();
$('#exportData').onclick=()=>{const blob=new Blob([JSON.stringify(store,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='itc-speaking-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
updateSource();updateSavedCount();render();
