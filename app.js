import {marked} from './lib/marked.esm.js';
const $=s=>document.querySelector(s), api='https://endeared-railroad-scored.ngrok-free.dev/abassu-api';
const icon=n=>'<svg class="i" aria-hidden="true"><use href="icons.svg#'+n+'"/></svg>';
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e};
const field=$('#input'),modal=$('#modal'),content=$('#content'),space=$('#space'),stream=$('#stream');
let token=sessionStorage.getItem('session'),data={chats:[],projects:[]},style='primal',online=false,register=false,project=null,chat=null,busy=false,controller,notice,sequence=0;
let thinking=true;
try{thinking=localStorage.getItem('abassu.thinking')!=='off'}catch{}
const mobile=()=>matchMedia('(max-width:800px)').matches;
const setTheme=v=>{document.documentElement.classList.toggle('dark',v);$('#theme').innerHTML=icon(v?'sun':'moon')};
function toast(text){
 const t=$('#toast');clearTimeout(notice);t.textContent=text;t.hidden=false;
 notice=setTimeout(()=>t.hidden=true,4000);
}
function report(err){
 if(modal.open){
  let e=content.querySelector('.error');if(!e){e=node('p','error');content.append(e)}e.textContent=err.message;
 }else toast(err.message);
}
function signout(){
 controller?.abort();sequence++;sessionStorage.removeItem('session');token=null;data={chats:[],projects:[]};
 modal.close();space.classList.remove('drawer','closed');space.hidden=true;$('#gate').hidden=false;
 for(const el of ['#dialogue','#folders','#recents','#content','#crumb','#account strong','.avatar'])$(el).replaceChildren();
 field.value='';$('#auth').reset();$('#authError').textContent='';chat=project=null;online=false;style='primal';setTheme(false);
}
async function request(path,method='GET',body,signal){
 let res;
 try{res=await fetch(api+path,{method,signal,credentials:'omit',cache:'no-store',redirect:'error',
 headers:{'ngrok-skip-browser-warning':'1',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},
 body:body?JSON.stringify(body):undefined})}
 catch(e){if(signal?.aborted)throw e;throw Error('Сервер недоступен. Проверьте соединение и повторите попытку.')}
 if(!res.ok){
  if(res.status===401&&!path.startsWith('/auth/'))signout();
  const err=await res.json().catch(()=>({}));
  throw Error(typeof err.detail==='string'?err.detail:res.status===422?'Проверьте длину и формат полей.':'Сервер временно недоступен ('+res.status+').')
 }
 return path==='/ask'?res:res.json();
}
function updateStyle(){
 $('#style').innerHTML=icon(style==='primal'?'leaf':'message-square')+(style==='primal'?'Primal':'Обычный')+icon('chevron-down');
 document.querySelectorAll('#styles button').forEach(e=>e.classList.toggle('active',e.dataset.value===style));
 $('#think').setAttribute('aria-pressed',String(thinking));
 $('#web').setAttribute('aria-pressed',String(online));
 $('#hint').textContent=online?'Для поиска текст этого сообщения передаётся поисковым системам.':'Abassu может ошибаться. Проверяйте важную информацию.';
}
function resize(){field.style.height='auto';field.style.height=field.scrollHeight+'px';$('#send').disabled=!busy&&!field.value.trim()}
function lock(v){
 busy=v;$('#send').innerHTML=icon(v?'square':'arrow-up');$('#send').setAttribute('aria-label',v?'Остановить':'Отправить');
 $('#style').disabled=$('#web').disabled=$('#think').disabled=v;$('#styles').hidden=true;resize()
}
function canSwitch(){if(!busy)return true;toast('Сначала остановите ответ');return false}
function row(name,symbol,onClick,edit,selected){
 const r=node('div','row'+(selected?' active':''));
 const b=node('button','');b.innerHTML=icon(symbol)+'<span>'+esc(name)+'</span>';b.title=name;
 b.onclick=()=>{if(canSwitch()){modal.close();onClick()}};
 r.append(b);
 if(edit){const x=node('button','');x.innerHTML=icon('ellipsis');x.setAttribute('aria-label','Изменить '+name);x.onclick=()=>{if(canSwitch())edit()};r.append(x)}
 return r
}
function sidebar(){
 const folders=$('#folders'),list=$('#recents');
 folders.replaceChildren();list.replaceChildren();
 for(const p of data.projects)folders.append(row(p.title,p.id===project?'folder-open':'folder',()=>fresh(p.id===project?null:p.id),()=>editProject(p),p.id===project));
 if(!folders.childElementCount)folders.append(node('p','empty','Объедините чаты в проект'));
 for(const c of data.chats.filter(c=>!project||project===c.project))list.append(row(c.title,'message-square',()=>loadChat(c),()=>editChat(c),c.id===chat));
 if(!list.childElementCount)list.append(node('p','empty','Здесь появятся ваши диалоги'));
 const current=data.chats.find(r=>r.id===chat);
 const folder=data.projects.find(r=>r.id===project);
 $('#crumb').textContent=[folder?.title,current?.title].filter(Boolean).join(' / ')||'Abassu Chat';
 $('#edit').hidden=!(current||folder);
 $('#edit').onclick=()=>{if(canSwitch())current?editChat(current):editProject(folder)};
 $('#account strong').textContent=data.login;$('.avatar').textContent=data.login[0].toUpperCase();
}
async function refresh(){const session=token,next=await request('/state');if(session!==token)return;data=next;sidebar()}
function fresh(id=null){
 if(!canSwitch())return;
 ++sequence;project=id;chat=null;field.value='';online=false;style='primal';space.classList.remove('drawer');$('main').classList.add('fresh');
 $('#dialogue').replaceChildren();sidebar();updateStyle();resize();if(!mobile())field.focus()
}
async function enter(){
 await refresh();$('#gate').hidden=true;space.hidden=false;setTheme(localStorage.getItem('mode')==='dark');fresh()
}
$('#mode').onclick=()=>{
 register=!register;$('#code').hidden=!register;$('#invite').required=register;
 $('#heading').textContent=register?'Создать аккаунт':'С возвращением';
 $('#subtitle').textContent=register?'Выберите логин и пароль от 12 символов.':'Войдите, чтобы продолжить разговор.';
 $('#password').autocomplete=register?'new-password':'current-password';
 $('#enter').textContent=register?'Создать аккаунт':'Войти';$('#mode').textContent=register?'Уже есть аккаунт? Войти':'Регистрация по приглашению';
 $('#authError').textContent='';
};
$('#eye').onclick=()=>{const e=$('#password');e.type=e.type==='text'?'password':'text';$('#eye').innerHTML=icon(e.type==='text'?'eye-off':'eye')};
$('#auth').onsubmit=async e=>{
 e.preventDefault();$('#authError').textContent='';$('#enter').disabled=$('#mode').disabled=true;
 try{
  const result=await request('/auth/'+(register?'register':'login'),'POST',{login:$('#login').value.trim(),password:$('#password').value,invite:$('#invite').value.trim()});
  token=result.token;sessionStorage.setItem('session',token);e.target.reset();$('#password').type='password';$('#eye').innerHTML=icon('eye');if(register)$('#mode').onclick();
  await enter();
 }catch(err){$('#authError').textContent=err.message}
 finally{$('#enter').disabled=$('#mode').disabled=false}
};
function dialog(title,html,save){
 $('#modal h2').textContent=title;
 content.innerHTML=save?'<form>'+html+'<button class="primary">Сохранить</button></form>':html;
 if(save)content.querySelector('form').onsubmit=async e=>{
  e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;
  try{await save(Object.fromEntries(new FormData(e.target)));modal.close()}catch(err){report(err)}finally{button.disabled=false}
 };
 if(!modal.open)modal.showModal();content.querySelector('input')?.focus()
}
function remove(label,callback){
 const b=node('button','danger',label);
 b.onclick=()=>{if(confirm(label+'?'))callback().then(()=>modal.close()).catch(report)};content.append(b)
}
function editProject(p){
 dialog(p?'Настройки проекта':'Новый проект','<label>Название<input required maxlength="80" name="title" placeholder="Например, Разбор лекций" value="'+esc(p?.title)+'"></label><label>Инструкции для чатов<textarea name="instructions" maxlength="2000" rows="4" placeholder="Что учитывать в каждом ответе?">'+esc(p?.instructions)+'</textarea></label>',async values=>{
  const r=await request('/projects'+(p?'/'+p.id:''),p?'PATCH':'POST',values);await refresh();if(!p)fresh(r.id)
 });
 if(p)remove('Удалить проект и оставить чаты',async()=>{await request('/projects/'+p.id,'DELETE');if(project===p.id)project=null;await refresh()})
}
function editChat(c){
 dialog('Настройки чата','<label>Название<input required name="title" maxlength="100" value="'+esc(c.title)+'"></label><label>Проект<select name="project"><option value="">Без проекта</option>'+data.projects.map(p=>'<option value="'+p.id+'" '+(c.project===p.id?'selected':'')+'>'+esc(p.title)+'</option>').join('')+'</select></label>',async values=>{
  await request('/chats/'+c.id,'PATCH',{...values,project:values.project||null});if(chat===c.id)project=values.project||null;await refresh()
 });
 remove('Удалить чат безвозвратно',async()=>{await request('/chats/'+c.id,'DELETE');if(chat===c.id)fresh(project);await refresh()})
}
function find(){
 if(!canSwitch())return;
 dialog('Поиск чатов','<input id="query" type="search" placeholder="Поиск по названию"><div id="results"></div>');
 const q=$('#query'),r=$('#results');
 q.oninput=()=>{r.replaceChildren();for(const c of data.chats.filter(c=>c.title.toLowerCase().includes(q.value.toLowerCase())))r.append(row(c.title,'message-square',()=>loadChat(c)));if(!r.childElementCount)r.textContent='Ничего не найдено'};
 q.oninput()
}
$('#account').onclick=()=>{
 dialog(data.login,'<button class="nav" id="change">'+icon('key-round')+'Изменить пароль</button><button class="nav" id="leave">'+icon('log-out')+'Выйти</button>');
 $('#leave').onclick=async()=>{try{await request('/session','DELETE')}catch(err){toast(err.message)}finally{signout()}};
 $('#change').onclick=()=>dialog('Сменить пароль','<label>Текущий пароль<input type="password" name="old" autocomplete="current-password" required></label><label>Новый пароль<input type="password" name="new" autocomplete="new-password" required minlength="12" maxlength="128"></label>',async body=>{await request('/password','POST',body);toast('Пароль изменён')})
};
function markdown(el,text){
 el.innerHTML=DOMPurify.sanitize(marked.parse(text,{breaks:true}),{ALLOWED_TAGS:['p','ul','ol','li','pre','code','em','strong','blockquote','a','h1','h2','h3','h4','br','hr','table','thead','tbody','th','tr','td','del'],ALLOWED_ATTR:['href'],ALLOW_DATA_ATTR:false});
 for(const a of el.querySelectorAll('a')){
  if(!/^https?:\/\//i.test(a.getAttribute('href')||''))a.removeAttribute('href');
  else{a.target='_blank';a.rel='noopener noreferrer'}
 }
}
function turn(item){
 const root=$('#dialogue'),ask=node('div','ask',item.text),answer=node('div','answer'),md=node('div','md');
 answer.innerHTML='<div class="reply-label"><img alt="" src="mark.svg">Abassu <small>'+(item.style==='primal'?'Primal':'Обычный')+(item.thinking?' · Размышление':'')+'</small></div>';
 answer.append(md);root.append(ask,answer);
 const finish=()=>{
  markdown(md,item.answer);
  if(item.partial)answer.append(node('small','','Ответ прерван'));
  if(item.sources?.length){
   const links=node('details','sources');links.append(node('summary','','Источники · '+item.sources.length));
   const entries=item.sources.map((s,i)=>{
    const row=node('div','source-row'),web=/^https?:\/\//i.test(s.url);
    const label=node(web?'a':'strong','',(i+1)+'. '+s.title);
    if(web){label.href=s.url;label.target='_blank';label.rel='noopener noreferrer'}
    row.tabIndex=-1;row.append(label);
    if(s.kind)row.append(node('span','source-kind',s.kind));
    if(s.snippet)row.append(node('div','snippet',s.snippet));
    links.append(row);return row
   });
   answer.append(links);
   const walker=document.createTreeWalker(md,NodeFilter.SHOW_TEXT),texts=[];
   while(walker.nextNode())if(!walker.currentNode.parentElement.closest('code,pre,a'))texts.push(walker.currentNode);
   for(const t of texts){
    const parts=t.data.split(/(\[\d{1,2}\])/g);
    if(parts.length<2)continue;
    t.replaceWith(...parts.map((part,k)=>{
     if(k%2===0)return part;
     const i=Number(part.slice(1,-1))-1,row=entries[i];
     if(!row)return part;
     const ref=node('button','citation',part);
     ref.title=item.sources[i].title;ref.setAttribute('aria-label','Источник '+(i+1)+' — '+ref.title);
     ref.onclick=()=>{links.open=true;row.focus({preventScroll:true});row.scrollIntoView({block:'nearest'})};
     return ref
    }))
   }
  }
  for(const [name,title,act] of [['copy','Скопировать ответ',async()=>{try{await navigator.clipboard.writeText(item.answer);toast('Ответ скопирован')}catch{toast('Выделите текст для копирования')}}],['pencil','Вернуть вопрос в поле ввода',()=>{if(canSwitch()){field.value=item.text;resize();field.focus()}}]]){
   const b=node('button','');b.title=title;b.setAttribute('aria-label',title);b.innerHTML=icon(name);b.onclick=act;answer.append(b)
  }
 };
 return {md,finish,remove:()=>{ask.remove();answer.remove()}}
}
async function loadChat(c){
 const requestId=++sequence;
 try{
  const turns=await request('/chats/'+c.id);if(requestId!==sequence)return;
  chat=c.id;project=c.project;style=c.style;online=false;field.value='';space.classList.remove('drawer');$('main').classList.remove('fresh');
  $('#dialogue').replaceChildren();for(const item of turns)turn(item).finish();sidebar();updateStyle();resize();stream.scrollTop=stream.scrollHeight;
 }catch(err){report(err)}
}
async function send(){
 if(busy){controller.abort();return}
 const text=field.value.trim();if(!text)return;
 ++sequence;const current=sequence;
 controller=new AbortController();lock(true);field.value='';resize();$('main').classList.remove('fresh');
 const item={text,style,thinking,answer:'',sources:[]},view=turn(item);
 view.md.textContent='Подключаюсь…';stream.scrollTop=stream.scrollHeight;
 let done=false,timer;
 const stopTimer=()=>{clearInterval(timer);timer=undefined};
 try{
  const res=await request('/ask','POST',{text,chat,project,style,web:online,thinking},controller.signal);
  const reader=res.body.pipeThrough(new TextDecoderStream()).getReader();let buf='';
  while(true){
   const part=await reader.read();if(part.done)break;
   buf+=part.value;const rows=buf.split('\n');buf=rows.pop();
   const follow=stream.scrollHeight-stream.scrollTop-stream.clientHeight<140;
   for(const line of rows){
    if(!line)continue;
    const r=JSON.parse(line);
    if(r.error)throw Error(r.error);
    if(r.status)view.md.textContent=r.status;
    if(r.thinking&&!timer){
     const started=performance.now();
     timer=setInterval(()=>{view.md.textContent='Обдумываю ответ… '+Math.floor((performance.now()-started)/1000)+' с'},1000);
    }
    if(r.delta){if(timer)stopTimer();item.answer+=r.delta}
    if(r.sources)item.sources=r.sources;
    if(r.done){done=true;chat=r.id;item.partial=r.partial}
   }
   if(item.answer){view.md.style.whiteSpace='pre-wrap';view.md.textContent=item.answer}
   if(follow)stream.scrollTop=stream.scrollHeight;
  }
  if(!done)throw Error('Ответ прервался. Проверьте соединение.')
 }catch(err){
  if(sequence!==current)return;
  if(!controller.signal.aborted)toast(err.message);
  if(!item.answer){view.remove();field.value=text;if(!chat)$('main').classList.add('fresh')}
  else item.partial=true
 }finally{
  stopTimer();
  if(sequence===current){
   if(item.answer){view.md.style.whiteSpace='';view.finish();if(stream.scrollHeight-stream.scrollTop-stream.clientHeight<260)stream.scrollTop=stream.scrollHeight}
   if(item.answer||done){try{await refresh();if(!done&&!chat&&data.chats[0]?.title===text.replace(/\s+/g,' ').slice(0,60))chat=data.chats[0].id;sidebar()}catch(err){report(err)}}
  }
  lock(false)
 }
}
for(const el of document.querySelectorAll('[data-i]'))el.innerHTML=icon(el.dataset.i);
for(let i=0;i<32;i++)$('#curves').insertAdjacentHTML('beforeend','<path d="M-20 '+(384+i*5)+' C170 '+(380+i*4)+' 355 '+(610+i*6)+' 840 '+(467+i*4)+'"/>');
for(const el of document.querySelectorAll('.collapse'))el.onclick=()=>space.classList.toggle(mobile()?'drawer':'closed');
$('#veil').onclick=()=>space.classList.remove('drawer');
$('#theme').onclick=()=>{const d=!document.documentElement.classList.contains('dark');setTheme(d);localStorage.setItem('mode',d?'dark':'light')};
$('#new').onclick=$('#topNew').onclick=()=>fresh(project);
$('#find').onclick=find;$('#projectAdd').onclick=()=>{if(canSwitch())editProject()};
$('#close').onclick=()=>modal.close();
$('#style').onclick=()=>$('#styles').hidden=!$('#styles').hidden;
for(const el of document.querySelectorAll('#styles button'))el.onclick=()=>{style=el.dataset.value;updateStyle()};
$('#think').onclick=()=>{
 thinking=!thinking;updateStyle();
 try{localStorage.setItem('abassu.thinking',thinking?'on':'off')}catch{}
};
$('#web').onclick=()=>{online=!online;updateStyle()};
document.addEventListener('click',e=>{if(!$('#style').contains(e.target))$('#styles').hidden=true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#styles').hidden=true;space.classList.remove('drawer')}if(!space.hidden&&!modal.open&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find()}});
field.oninput=resize;field.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!mobile()){e.preventDefault();if(!busy)send()}};
$('#send').onclick=send;
if(token)enter().catch(err=>{signout();$('#authError').textContent=err.message})
