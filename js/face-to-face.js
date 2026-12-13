'use strict';
function shuffle(items){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function buildDeck(pool, count){
 const groups=new Map(), seen=new Set();
 for(const p of pool){if(!p||typeof p.id!=='string'||typeof p.group!=='string'||seen.has(p.id))continue;seen.add(p.id);if(!groups.has(p.group))groups.set(p.group,[]);groups.get(p.group).push(p);}
 const valid=[...groups.values()].filter(g=>g.length>=4);
 if(!valid.length)return [];
 const deck=[];let candidates=[];
 while(deck.length<count){if(!candidates.length)candidates=shuffle(valid.flat());const target=candidates.pop();const choices=shuffle([target,...shuffle(groups.get(target.group).filter(p=>p.id!==target.id)).slice(0,3)]);deck.push({target,choices});}
 return deck;
}
document.addEventListener('DOMContentLoaded',()=>{
 const $=id=>document.getElementById(id);
 const setup=$('duo-setup'),game=$('duo-game'),summary=$('duo-summary'),category=$('duo-category'),status=$('duo-status');
 const panels=[$('duo-a'),$('duo-b')], imageCache=new Map();
 const root='https://raw.githubusercontent.com/nakacy0919-Git/SimilarPhoto/53625ffce31f14200a3b4eced23e5fd2c3099211/';
 const cdn='https://cdn.jsdelivr.net/gh/nakacy0919-Git/SimilarPhoto@53625ffce31f14200a3b4eced23e5fd2c3099211/';
 const pathPattern=/^images\/(?:000|100|200|300|400|500|600|700|800|900|1000)\/\d{3,4}\.webp$/;
 const filePattern=/^[a-zA-Z0-9_-]+\.(webp|png|jpe?g)$/;
 let data=[], deck=[], index=0,score=0,answered=0,speaker=0,firstSpeaker=0,phase='setup',reviewLimit=1,reviews=0,chosen=null,style='free',sound=true,token=0,loadedImages=null;
 function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
 function button(text,handler,cls='duo-primary'){const n=el('button',cls,text);n.type='button';n.addEventListener('click',handler);return n;}
 function show(which){setup.hidden=which!=='setup';game.hidden=which!=='game';summary.hidden=which!=='summary';}
 function loadImage(url){return new Promise((resolve,reject)=>{const i=new Image();let done=false;const t=setTimeout(()=>finish(false),12000);function finish(ok){if(done)return;done=true;clearTimeout(t);i.onload=i.onerror=null;ok?resolve(url):reject(new Error('Image unavailable'));}i.onload=()=>finish(true);i.onerror=()=>finish(false);i.src=url;});}
 function cached(item){
   if(!imageCache.has(item.id)){
     const p=item.sourcePath?loadImage(root+item.sourcePath).catch(()=>loadImage(cdn+item.sourcePath)):loadImage('assets/images/'+item.filename);
     imageCache.set(item.id,p);p.catch(()=>{if(imageCache.get(item.id)===p)imageCache.delete(item.id);});
   }
   return imageCache.get(item.id);
 }
 function photo(item){const img=el('img');img.alt='';img.draggable=false;img.src=loadedImages.get(item.id);return img;}
 function header(p,isSpeaker){const h=el('div','duo-role');h.append(el('span','',p===0?'PLAYER A':'PLAYER B'),el('span','',isSpeaker?'SPEAKER · 説明役':'LISTENER · 解答役'));return h;}
 function dark(body,title,note){const box=el('div','duo-dark');box.append(el('strong','',title),el('p','',note));body.append(box);return box;}
 function hud(){for(const id of ['duo-round','duo-round-mirror'])$(id).textContent='ROUND '+(index+1)+' / '+deck.length;for(const id of ['duo-score','duo-score-mirror'])$(id).textContent='TEAM  '+score+' ✓';}
 function speakerPrompt(){return style==='ask'?'相手の質問に英語で答えよう。':style==='describe'?'色・数・位置・動作を英語で説明しよう。':'説明や質問を交わして、正しい写真を探そう。';}
 function render(){
   hud();
   for(let p=0;p<2;p++){
     const isSpeaker=p===speaker,panel=panels[p],body=el('div','duo-body');
     panel.replaceChildren(header(p,isSpeaker),body);
     if(phase==='loading'){dark(body,'LOADING PHOTOS','写真を準備しています。');continue;}
     if(phase==='error'){const d=dark(body,'PHOTO UNAVAILABLE','画像の読み込みに失敗しました。');if(isSpeaker){d.append(button('再試行 / Retry',prepare),button('問題をスキップ / Skip',skip,'duo-secondary'));}continue;}
     if(phase==='ready'||phase==='review-ready'){
       const d=dark(body,isSpeaker?'SECRET PHOTO':'LOOK AWAY',isSpeaker?'相手が画面を見ていないことを確認してください。':'相手が写真を確認するまで、顔を上げて待とう。');
       if(isSpeaker)d.append(button('写真を見る / Reveal',()=>{phase='reveal';render();}));continue;
     }
     if(phase==='reveal'){
       if(isSpeaker){const box=el('div','duo-secret');box.append(photo(deck[index].target));body.append(box,button('覚えた！ / Hide & Talk',()=>{phase='guess';render();}));}
       else dark(body,'LOOK AWAY','写真が消えるまで画面を見ないでね。');
       continue;
     }
     if(phase==='guess'||phase==='result'){
       if(isSpeaker){
         if(phase==='guess'){
           const d=dark(body,'PHOTO HIDDEN · SPEAK!',speakerPrompt());
           d.append(el('p','duo-note','I can see … / It is next to … / What color …?'));
           if(reviews<reviewLimit)d.append(button('再確認 / Review'+(reviewLimit<99?' ('+(reviewLimit-reviews)+')':''),()=>{reviews++;phase='review-ready';render();},'duo-secondary'));
         }else{
           const good=chosen===deck[index].target.id;
           const d=dark(body,good?'✓ GREAT TEAMWORK!':'✗ TRY AGAIN NEXT ROUND',good?'二人で正解できました！':'違いを確認して、次の問題に挑戦しよう。');
           d.append(el('p','duo-note',deck[index].target.key_phrase||''),button(index+1===deck.length?'結果を見る / Results':'役割交代 / Next',next));
         }
       }else{
         const caption=el('p','duo-note',phase==='result'?(chosen===deck[index].target.id?'✓ Correct!':'正解は緑色の枠です。'):(style==='ask'?'英語で質問して正解を探そう。':'相手の英語を聞き、写真を選ぼう。'));body.append(caption);
         const grid=el('div','duo-choices');
         deck[index].choices.forEach((item,i)=>{
           const b=button('',()=>answer(item.id),'duo-choice');
           b.setAttribute('aria-label','写真 '+String.fromCharCode(65+i));
           b.append(photo(item),el('span','',String.fromCharCode(65+i)));
           if(phase==='result'){b.disabled=true;if(item.id===deck[index].target.id)b.classList.add('is-correct');else if(item.id===chosen)b.classList.add('is-wrong');}
           grid.append(b);
         });body.append(grid);
         if(phase==='result')body.append(button(index+1===deck.length?'結果 / Results':'次へ / Next',next,'duo-secondary'));
       }
     }
   }
 }
 async function prepare(){
   const myToken=++token;phase='loading';loadedImages=null;render();
   try{const current=deck[index];const urls=await Promise.all(current.choices.map(cached));if(myToken!==token)return;loadedImages=new Map(current.choices.map((p,i)=>[p.id,urls[i]]));phase='ready';render();}
   catch(e){if(myToken!==token)return;phase='error';render();}
 }
 function playSound(good){if(!sound)return;const a=$(good?'duo-correct':'duo-wrong');try{a.currentTime=0;Promise.resolve(a.play()).catch(()=>{});}catch{}}
 function answer(id){if(phase!=='guess'||!deck[index].choices.some(p=>p.id===id))return;chosen=id;answered++;const good=id===deck[index].target.id;if(good)score++;phase='result';render();playSound(good);}
 function next(){if(phase!=='result')return;advance();}
 function skip(){if(phase!=='error')return;advance();}
 function advance(){if(index+1>=deck.length){finish();return;}index++;speaker=1-speaker;reviews=0;chosen=null;prepare();}
 function finish(){token++;phase='summary';for(const p of panels)p.replaceChildren();$('duo-final').textContent=score+' / '+answered;show('summary');}
 function start(){
   if(!data.length)return;
   const pool=window.PHOTO_CATEGORIES.pool(data,category.value);
   deck=buildDeck(pool,Number($('duo-rounds').value));if(!deck.length){status.textContent='このカテゴリーには4枚組がありません。';return;}
   index=score=answered=reviews=0;chosen=null;speaker=firstSpeaker;firstSpeaker=1-firstSpeaker;style=$('duo-style').value;reviewLimit=Number($('duo-review').value);
   show('game');prepare();
 }
 $('duo-start').addEventListener('click',start);$('duo-replay').addEventListener('click',start);
 $('duo-change').addEventListener('click',()=>{phase='setup';show('setup');});
 $('duo-end').addEventListener('click',()=>{if(confirm('ゲームを終了しますか？ / End mission?'))finish();});
 $('duo-sound').addEventListener('click',()=>{sound=!sound;$('duo-sound').textContent=sound?'♪ SE':'SE OFF';$('duo-sound').setAttribute('aria-pressed',String(sound));});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='reveal'){phase='ready';render();}});
 async function init(){
   try{
     const res=await fetch('data/content.json');if(!res.ok)throw new Error('Data unavailable');const original=await res.json();if(!Array.isArray(original))throw new Error('Invalid data');
     const imported=Array.isArray(window.SIMILAR_PHOTO_LIBRARY)?window.SIMILAR_PHOTO_LIBRARY:[];
     const visual=window.SIMILARPHOTO_VISUAL_GROUPS||{};
     const items=[...original,...imported.map(item=>{const m=visual[item.sourcePath];return m?{...item,group:m.group,visualDistance:m.distance,needsVisualReview:m.needsReview===true}:item;})];
     const ids=new Set(),files=new Set();data=items.filter(p=>{if(!p||typeof p.id!=='string'||typeof p.group!=='string'||typeof p.filename!=='string'||!filePattern.test(p.filename)||ids.has(p.id)||files.has(p.filename)||(p.sourcePath&&!pathPattern.test(p.sourcePath)))return false;ids.add(p.id);files.add(p.filename);return true;});
     const categories=window.PHOTO_CATEGORIES.options(data);if(!categories.length)throw new Error('No categories');
     category.replaceChildren();for(const c of categories){const opt=el('option','',c.emoji+' '+c.ja+' / '+c.en);opt.value=c.id;category.append(opt);}
     category.disabled=false;$('duo-start').disabled=false;status.textContent=window.PHOTO_CATEGORIES.pool(data,'all').length+'枚の写真 · 既存教材を使用';
   }catch(e){status.textContent='写真教材を読み込めませんでした。ページを再読み込みしてください。';console.error(e);}
 }
 init();
});