const P=PropertiesService.getScriptProperties(), C=CacheService.getScriptCache();
const MODEL='openai/gpt-oss-120b', FREE=20, TOTAL=100;
const AREAS='北海道 青森 岩手 宮城 秋田 山形 福島 茨城 栃木 群馬 埼玉 千葉 東京 神奈川 新潟 富山 石川 福井 山梨 長野 岐阜 静岡 愛知 三重 滋賀 京都 大阪 兵庫 奈良 和歌山 鳥取 島根 岡山 広島 山口 徳島 香川 愛媛 高知 福岡 佐賀 長崎 熊本 大分 宮崎 鹿児島 沖縄'.split(' ');
const COORD=[[43.06,141.35],[40.82,140.74],[39.70,141.15],[38.27,140.87],[39.72,140.10],[38.24,140.34],[37.76,140.47],[36.37,140.47],[36.56,139.88],[36.39,139.06],[35.86,139.65],[35.61,140.12],[35.69,139.69],[35.45,139.64],[37.92,139.04],[36.70,137.21],[36.59,136.63],[36.06,136.22],[35.66,138.57],[36.65,138.18],[35.42,136.76],[34.98,138.38],[35.18,136.91],[34.73,136.51],[35,135.87],[35.02,135.76],[34.69,135.50],[34.69,135.19],[34.69,135.80],[34.23,135.17],[35.50,134.24],[35.47,133.05],[34.66,133.93],[34.39,132.46],[34.19,131.47],[34.07,134.55],[34.34,134.04],[33.84,132.77],[33.56,133.53],[33.59,130.40],[33.25,130.30],[32.75,129.87],[32.80,130.71],[33.24,131.61],[31.91,131.42],[31.56,130.56],[26.21,127.68]];
function get(k,d){return JSON.parse(P.getProperty(k)||JSON.stringify(d));}
function put(k,v){P.setProperty(k,JSON.stringify(v));}
function lock(f){const l=LockService.getScriptLock();l.waitLock(10000);try{return f();}finally{l.releaseLock();}}
function day(fmt='yyyyMMdd'){return Utilities.formatDate(new Date(),'Asia/Tokyo',fmt);}
function doGet(e){if(e&&e.parameter.shop)return HtmlService.createHtmlOutputFromFile('Shop').setTitle('CLASS Pay TEST');return HtmlService.createHtmlOutput('CLASS AI Online');}
// GAS cannot verify LINE signatures. Use only in a limited test group.
function doPost(e){try{if(!P.getProperty('WEBHOOK_KEY')||e.parameter.key!==P.getProperty('WEBHOOK_KEY'))return HtmlService.createHtmlOutput('Denied');const d=JSON.parse(e.postData.contents);for(const ev of d.events||[]){try{if(ev.type!=='message'||ev.message.type!=='text'||!ev.source.userId)continue;const id=ev.webhookEventId;if(id&&lock(()=>{if(C.get('E'+id))return true;C.put('E'+id,'1',21600);return false;}))continue;const t=ev.message.text.trim(),u=ev.source.userId;const warning=guard(ev,t,u);const r=warning||vroute(t,u,ev.source);if(r)line('reply',{replyToken:ev.replyToken,messages:[typeof r==='string'?{type:'text',text:r.slice(0,4500)}:r]});}catch(err){console.log('Event failed: '+err.name);}}}catch(err){console.log('Webhook failed');}return HtmlService.createHtmlOutput('OK');}
function line(type,data){const r=UrlFetchApp.fetch('https://api.line.me/v2/bot/message/'+type,{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+P.getProperty('LINE_ACCESS_TOKEN')},payload:JSON.stringify(data),muteHttpExceptions:true});console.log('LINE '+r.getResponseCode());if(r.getResponseCode()!==200)P.setProperty('ERROR7',day('yyyy/MM/dd HH:mm')+' LINE HTTP '+r.getResponseCode());return r.getResponseCode()===200;}
function push(to,t){return line('push',{to,messages:[{type:'text',text:t.slice(0,4500)}]});}
function guard(ev,t,u){if(!ev.source.groupId||u===P.getProperty('ADMIN_ID')||P.getProperty('GUARD')==='off')return '';return lock(()=>{const k='G'+ev.source.groupId+u,now=Date.now(),a=JSON.parse(C.get(k)||'[]').filter(x=>now-x[0]<10000);a.push([now,t.slice(0,200)]);C.put(k,JSON.stringify(a.slice(-10)),30);const mentions=ev.message.mention?.mentionees?.length||0;if(a.length<8&&a.filter(x=>x[1]===t.slice(0,200)).length<4&&mentions<5)return '';if(C.get('W'+u))return '連投を控えてください。';C.put('W'+u,'1',60);const n=get('WARN_'+u,0)+1;put('WARN_'+u,n);if(n>=5)P.setProperty('BLOCK_'+u,'1');return '⚠️ 連投・大量メンション検知。警告 '+n+'回'+(n>=5?'／BOT利用制限':'');});}
function command(t,u,s){const a=u===P.getProperty('ADMIN_ID'),cmd=t.split(/\s+/)[0].toLowerCase(),arg=t.slice(cmd.length).trim(),hk='H'+(s.groupId||s.roomId||'private')+u;
if(cmd==='/ping')return '🟢 正常稼働中';if(cmd==='/id')return s.type==='user'?u+'\n権限：'+(a?'管理者':'一般'):'個人トークで実行してください。';
if(cmd==='/help')return '/ai 質問\n/weather 都道府県\n/earthquake\n/balance\n/usage\n/reset\n/translate 文章\n/calc 式\n/dice\n/omikuji\n/news\n/status\n/id'+(a?'\n管理者：/learn /knowledge /forget /personality /on /off /guard /block /unblock /warn /warnings /give /setgroup /setup /announce /backup':'');
if(cmd==='/setgroup'){if(!a||!s.groupId)return '管理者がグループで実行してください。';P.setProperty('GROUP_ID',s.groupId);return '通知先を登録しました。';}
if(!a&&P.getProperty('BLOCK_'+u))return 'BOT利用制限中です。';
if(cmd==='/status'||cmd==='/info')return 'v10.0 / '+MODEL+'\nAI：'+(P.getProperty('AI_DISABLED')?'停止':'稼働')+'\n決済なし・テスト運用';
if(cmd==='/reset'){C.remove(hk);return '会話をリセットしました。';}
if(cmd==='/balance'||cmd==='/usage')return 'プラン：'+plan8(u)+'\n無料残り（無料プラン用）：'+Math.max(0,FREE-get('F'+day()+u,0))+'回\n追加：'+get('TICKET_'+u,0)+'回\n今月の利用：'+get('M'+day('yyyyMM')+u,0)+'回';
if(cmd==='/weather')return weather(arg);if(cmd==='/earthquake')return quakeText(quakes()[0]);
if(cmd==='/dice')return '🎲 '+(1+Math.floor(Math.random()*6));if(cmd==='/omikuji')return ['大吉','中吉','小吉','吉','末吉'][Math.floor(Math.random()*5)];
if(cmd==='/news')return '最新ニュース：https://www3.nhk.or.jp/news/';
if(cmd==='/calc')return calc(arg);
if(cmd==='/ai'||cmd==='/translate'){if(!arg)return '内容を入力してください。';if(P.getProperty('AI_DISABLED'))return 'AI停止中';return ai(cmd==='/translate'?'次の文章を日本語に翻訳（日本語なら英語に翻訳）：'+arg:arg,u,hk);}
const admin=['/learn','/knowledge','/forget','/personality','/on','/off','/guard','/block','/unblock','/warn','/warnings','/give','/setup','/announce','/backup'];if(!admin.includes(cmd))return '';if(!a||s.type!=='user')return '管理者が個人トークで実行してください。';
if(cmd==='/learn')return lock(()=>{const k=get('KNOWLEDGE',[]);if(!arg||k.length>=20)return '内容を入力してください（上限20件）。';k.push(arg.slice(0,100));put('KNOWLEDGE',k);return '覚えました。';});
if(cmd==='/knowledge')return get('KNOWLEDGE',[]).map((x,i)=>(i+1)+'. '+x).join('\n')||'知識なし';
if(cmd==='/forget')return lock(()=>{const k=get('KNOWLEDGE',[]),n=Number(arg);if(!Number.isInteger(n)||n<1||n>k.length)return '番号が不正です。';k.splice(n-1,1);put('KNOWLEDGE',k);return '削除しました。';});
if(cmd==='/personality'){if(!arg)return '内容を入力してください。';P.setProperty('PERSONALITY',arg.slice(0,300));return '変更しました。';}
if(cmd==='/on'||cmd==='/off'){if(cmd==='/on')P.deleteProperty('AI_DISABLED');else P.setProperty('AI_DISABLED','1');return '変更しました。';}
if(cmd==='/guard'){if(!['on','off'].includes(arg))return '/guard on または off';P.setProperty('GUARD',arg);return '変更しました。';}
if(cmd==='/setup')return 'GASエディタで setup を実行してください。';
if(cmd==='/announce'){const g=P.getProperty('GROUP_ID');return g&&arg&&push(g,'お知らせ\n'+arg)?'送信しました。':'送信できません。';}
if(cmd==='/backup')return JSON.stringify({knowledge:get('KNOWLEDGE',[]),personality:P.getProperty('PERSONALITY'),guard:P.getProperty('GUARD')}).slice(0,4000);
const [target,num]=arg.split(/\s+/);if(!/^U[0-9a-f]{32}$/i.test(target||''))return 'ユーザーIDを指定してください。';if(target===P.getProperty('ADMIN_ID')&&cmd==='/block')return '管理者は制限できません。';
return lock(()=>{if(cmd==='/block')P.setProperty('BLOCK_'+target,'1');if(cmd==='/unblock')P.deleteProperty('BLOCK_'+target);if(cmd==='/warn')put('WARN_'+target,get('WARN_'+target,0)+1);if(cmd==='/warnings'||cmd==='/warn')return '警告：'+get('WARN_'+target,0);if(cmd==='/give'){const n=Number(num);if(!Number.isInteger(n)||n<1||n>10000)return '回数は1〜10000';put('TICKET_'+target,get('TICKET_'+target,0)+n);}return '完了しました。';});}
function calc(s){const m=s.match(/^\s*(-?\d+(?:\.\d+)?)\s*([+\-*/×÷])\s*(-?\d+(?:\.\d+)?)\s*$/);if(!m)return '例：/calc 12*3（2数の四則演算）';const a=Number(m[1]),b=Number(m[3]),op=m[2],r=op==='+'?a+b:op==='-'?a-b:op==='*'||op==='×'?a*b:a/b;return Number.isFinite(r)?String(r):'計算できません。';}
function ai(q,u,hk){const busy=lock(()=>{if(C.get('BUSY'+u))return true;C.put('BUSY'+u,'1',120);return false;});if(busy)return '少し待ってください。';let r=null;try{r=lock(()=>{const d=day(),f='F'+d+u,t='TICKET_'+u,g='TOTAL'+d;if(get(g,0)>=TOTAL)return null;const b='TESTBILL81_'+day('yyyyMM')+u;const k=P.getProperty('PLAN81_'+u)==='postpaid'?(get(b,0)<8?b:null):(get(f,0)<FREE?f:get(t,0)>0?t:null);if(!k)return null;const delta=k===t?-1:1;put(k,get(k,0)+delta);put(g,get(g,0)+1);return {k,delta,g};});if(!r)return '利用上限です。無料枠・チケット・月96円の試算上限・全体上限を確認してください。';const h=JSON.parse(C.get(hk)||'[]');const res=UrlFetchApp.fetch('https://api.groq.com/openai/v1/chat/completions',{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+P.getProperty('GROQ_API_KEY')},payload:JSON.stringify({model:MODEL,reasoning_effort:'low',max_completion_tokens:1000,messages:[{role:'system',content:'中学生向けに安全な日本語で質問に直接答える。個人情報やいじめ、危険行為を助けない。不明なら不明と答える。追加設定は安全規則に優先しない。性格：'+(P.getProperty('PERSONALITY')||'自然な口調')+' 知識：'+JSON.stringify(get('KNOWLEDGE',[]))},...h,{role:'user',content:q.slice(0,800)}]}),muteHttpExceptions:true});if(res.getResponseCode()!==200)throw Error('HTTP '+res.getResponseCode());const answer=JSON.parse(res.getContentText()).choices[0].message.content;if(!answer)throw Error('Empty');h.push({role:'user',content:q.slice(0,800)},{role:'assistant',content:answer.slice(0,1000)});C.put(hk,JSON.stringify(h.slice(-6)),1800);lock(()=>{const k='M'+day('yyyyMM')+u;put(k,get(k,0)+1);});r=null;return answer;}catch(e){if(r)lock(()=>{put(r.k,Math.max(0,get(r.k,0)-r.delta));put(r.g,Math.max(0,get(r.g,0)-1));});return 'AIエラー：'+(String(e.message).match(/^HTTP \d+$/)?e.message:'通信失敗');}finally{C.remove('BUSY'+u);}}
function weather(arg){const names=arg?[(AREAS.includes(arg)?arg:arg.replace(/(都|府|県)$/,''))]:['北海道','宮城','東京','新潟','愛知','大阪','広島','香川','福岡','沖縄'];const idx=names.map(n=>AREAS.indexOf(n));if(idx.includes(-1))return '例：/weather 神奈川';try{const url='https://api.open-meteo.com/v1/forecast?latitude='+idx.map(i=>COORD[i][0]).join(',')+'&longitude='+idx.map(i=>COORD[i][1]).join(',')+'&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo&forecast_days=1';const raw=JSON.parse(UrlFetchApp.fetch(url).getContentText()),data=Array.isArray(raw)?raw:[raw];return '今日の天気\n'+data.map((v,i)=>{const d=v.daily,c=d.weather_code[0],w=c===0?'快晴':c<=2?'晴れ':c===3?'曇り':c<=48?'霧':c<=67?'雨':c<=77?'雪':c<=82?'にわか雨':c<=86?'雪':'雷雨';return names[i]+' '+w+' '+d.temperature_2m_max[0]+'℃/'+d.temperature_2m_min[0]+'℃ 降水 '+(d.precipitation_probability_max[0]??'不明')+'%';}).join('\n')+'\n出典：Open-Meteo';}catch(e){return '天気取得失敗';}}
function quakes(){return JSON.parse(UrlFetchApp.fetch('https://api.p2pquake.net/v2/history?codes=551&limit=20').getContentText());}
function quakeText(q){if(!q?.earthquake)return '地震情報なし';const e=q.earthquake,h=e.hypocenter||{},scale={10:'1',20:'2',30:'3',40:'4',45:'5弱',50:'5強',55:'6弱',60:'6強',70:'7'},ts={None:'心配なし',Unknown:'不明',Checking:'確認中',NonEffective:'若干の海面変動',Watch:'注意報',Warning:'警報等'};return '⚠️ 地震情報\n発生：'+e.time+'\n震源：'+(h.name||'不明')+'\n最大震度：'+(scale[e.maxScale]||'不明')+'\nM：'+(h.magnitude>=0?h.magnitude:'不明')+'\n深さ：'+(h.depth>=0?h.depth+'km':'不明')+'\n津波：'+(ts[e.domesticTsunami]||'不明')+'\n出典：P2P地震情報\nhttps://www.jma.go.jp/';}
function checkEarthquake(){const g=P.getProperty('GROUP_ID');if(!g)return;const list=quakes();let seen=get('QUAKE_SEEN',null);if(seen===null){put('QUAKE_SEEN',list.map(q=>q.id));return;}for(const q of list.slice().reverse()){if(!q.id||seen.includes(q.id)||!(q.earthquake?.maxScale>=10))continue;if(!push(g,quakeText(q)))break;seen.push(q.id);put('QUAKE_SEEN',seen.slice(-100));}}
function morning(){const g=P.getProperty('GROUP_ID');if(!g||P.getProperty('MORNING_SENT')===day())return;if(push(g,'おはようございます！☀️\n'+day('yyyy/MM/dd')+'\n'+weather('')+'\n今日も一日頑張ろう！'))P.setProperty('MORNING_SENT',day());}
function cleanup(){const d=day(),m=day('yyyyMM');lock(()=>P.getKeys().forEach(k=>{if(/^(F|TOTAL)\d{8}/.test(k)&&!k.startsWith('F'+d)&&!k.startsWith('TOTAL'+d))P.deleteProperty(k);if(/^M\d{6}U/.test(k)&&k.slice(1,7)<m&&Number(k.slice(1,7))<Number(Utilities.formatDate(new Date(Date.now()-95*86400000),'Asia/Tokyo','yyyyMM')))P.deleteProperty(k);}));}
function setup(){if(!P.getProperty('WEBHOOK_KEY'))P.setProperty('WEBHOOK_KEY',Utilities.getUuid()+Utilities.getUuid());const names=['morning','checkEarthquake','cleanup','homeworkReminder','checkPayments9'];ScriptApp.getProjectTriggers().forEach(t=>{if(names.includes(t.getHandlerFunction()))ScriptApp.deleteTrigger(t);});ScriptApp.newTrigger('morning').timeBased().atHour(6).nearMinute(0).everyDays(1).inTimezone('Asia/Tokyo').create();ScriptApp.newTrigger('checkEarthquake').timeBased().everyMinutes(1).create();ScriptApp.newTrigger('homeworkReminder').timeBased().atHour(18).everyDays(1).inTimezone('Asia/Tokyo').create();ScriptApp.newTrigger('cleanup').timeBased().atHour(3).everyDays(1).inTimezone('Asia/Tokyo').create();}

// v6 panels: all financial features are simulations only.
function panel(title,desc,items,color){
 const rows=[];
 for(let i=0;i<items.length;i+=2){
  const cells=items.slice(i,i+2).map(([label,value])=>({type:'box',layout:'vertical',flex:1,backgroundColor:'#F1F5F9',cornerRadius:'12px',paddingAll:'14px',justifyContent:'center',height:'68px',action:{type:'message',label:label,text:value},contents:[{type:'text',text:label,wrap:true,align:'center',weight:'bold',size:'sm',color:'#172B4D'}]}));
  if(cells.length===1)cells.push({type:'filler',flex:1});
  rows.push({type:'box',layout:'horizontal',spacing:'sm',contents:cells});
 }
 return {type:'flex',altText:title.slice(0,400),contents:{type:'bubble',size:'mega',header:{type:'box',layout:'vertical',backgroundColor:color,paddingAll:'18px',spacing:'sm',contents:[{type:'text',text:'CLASS AI  /  MENU',size:'xs',color:'#FFFFFF'},{type:'text',text:title,color:'#FFFFFF',weight:'bold',size:'xl',wrap:true},{type:'text',text:desc,color:'#FFFFFF',size:'sm',wrap:true}]},body:{type:'box',layout:'vertical',paddingAll:'14px',spacing:'sm',contents:rows},footer:{type:'box',layout:'vertical',contents:[{type:'text',text:'CLASS AI  •  TEST MODE',size:'xs',align:'center',color:'#64748B'}]}}};
}
function memberPanel(a){const items=[['AIに質問','AIに質問'],['天気予報','天気メニュー'],['地震情報','/earthquake'],['翻訳','翻訳する'],['計算機','計算する'],['お楽しみ','お楽しみ'],['ショップ','ショップ'],['マイページ','マイページ'],['使い方','使い方']];if(a)items.push(['管理者パネル','管理者パネル']);return panel('メンバーメニュー','使いたい機能を選んでね',items,'#163C64');}
function adminPanel(){return panel('管理者パネル','管理者専用・個人トーク', [['AI設定','AI設定'],['知識管理','知識管理'],['メンバー管理','メンバー管理'],['荒らし対策','荒らし設定'],['ショップ管理','ショップ管理'],['利用統計','利用統計'],['お知らせ','お知らせ作成'],['自動通知設定','通知設定'],['設定バックアップ','/backup'],['メンバーメニュー','メンバーメニュー']],'#503478');}
function promptMode(u,s,cmd,msg){C.put('MODE'+u,cmd,300);return msg+'\n5分以内に入力してください。キャンセルは「メニュー」。';}
function panelRoute(t,u,s){const a=u===P.getProperty('ADMIN_ID'),priv=s.type==='user',mode='MODE'+u,admin=a&&priv;
if(t==='/help'||t==='メニュー'||t==='メンバーメニュー'||t==='/menu'){C.remove(mode);return memberPanel(admin);}
if(t==='管理者パネル'||t==='/adminhelp'){C.remove(mode);return admin?adminPanel():'管理者が個人トークで操作してください。';}
if(!a&&P.getProperty('BLOCK_'+u))return t.startsWith('/')?'BOT利用制限中です。':'';
if(t==='使い方')return '「メニュー」と送るとボタンが表示されます。AIに質問を押して質問を入力してください。無料プランは1日20回。後払いプランは最初から1回答12円の試算。ショップと後払いはテスト専用で請求されません。';
if(t==='AIに質問'||t==='翻訳する'||t==='計算する'){if(!priv)return '個人トークでメニューを開くか、/ai 質問 の形式で送ってください。';return promptMode(u,s,t==='AIに質問'?'/ai':t==='翻訳する'?'/translate':'/calc',t==='AIに質問'?'質問を送ってね。':t==='翻訳する'?'翻訳したい文章を送ってね。':'例：12*3');}
if(t==='天気メニュー')return panel('天気予報','全国または地域を選択',[['全国','/weather'],['神奈川','/weather 神奈川'],['東京','/weather 東京'],['都道府県を入力','地域を入力'],['戻る','メニュー']],'#247B92');
if(t==='地域を入力')return priv?promptMode(u,s,'/weather','都道府県名を送ってね。'):'例：/weather 神奈川';
if(t==='お楽しみ')return panel('お楽しみ','好きな機能を選択',[['サイコロ','/dice'],['おみくじ','/omikuji'],['ニュース','/news'],['戻る','メニュー']],'#247B92');
if(t==='ショップ'||t==='/shop')return priv?panel('テストショップ','購入・請求は発生しません',[['10回 / 100円','試算 10'],['30回 / 280円','試算 30'],['50回 / 450円','試算 50'],['100回 / 800円','試算 100'],['200回 / 1500円','試算 200'],['500回 / 3500円','試算 500'],['プラン選択','プラン選択'],['戻る','メニュー']],'#16754A'):'ショップは個人トークで開いてください。';
if(/^試算 (10|30|50|100|200|500)$/.test(t)&&priv){const n=Number(t.split(' ')[1]);return n+'回分：'+({10:100,30:280,50:450,100:800,200:1500,500:3500}[n])+'円（表示のみ。購入・付与なし）';}
if(t==='マイページ'||t==='/mypage')return priv?panel('マイページ',command('/balance',u,s)+'\n今月の後払い試算：'+get('TESTBILL81_'+day('yyyyMM')+u,0)*12+'円',[['利用状況','/usage'],['プラン選択','プラン選択'],['月別明細','月別明細'],['会話リセット','/reset'],['戻る','メニュー']],'#163C64'):'個人トークで開いてください。';
if(t==='後払い設定'&&priv)return panel('後払いシミュレーション','実際の請求なし。無料・追加枠の後に1回12円、月96円まで。現在：'+(P.getProperty('TESTPOST_'+u)==='1'?'ON':'OFF'),[['試算を開始','試算開始確認'],['試算を停止','試算停止'],['戻る','マイページ']],'#16754A');
if(t==='試算開始確認'&&priv)return panel('確認','実際の支払いは発生しません。月50回答まで。',[['同意して試算開始','試算開始'],['キャンセル','マイページ']],'#16754A');
if(priv&&(t==='試算開始'||t==='試算停止')){if(t==='試算開始')P.setProperty('TESTPOST_'+u,'1');else P.deleteProperty('TESTPOST_'+u);return '後払い試算を'+(t==='試算開始'?'開始':'停止')+'しました。請求なし。';}
if(t==='月別明細'&&priv)return P.getKeys().filter(k=>/^TESTBILL81_\d{6}U/.test(k)&&k.endsWith(u)).sort().reverse().slice(0,12).map(k=>k.slice(11,17)+'：'+get(k,0)+'回 / '+get(k,0)*12+'円（試算）').join('\n')||'試算履歴なし';
const menus={'AI設定':[['AI起動','/on'],['AI停止','/off'],['性格変更','性格入力']],'知識管理':[['知識を追加','知識入力'],['知識一覧','/knowledge'],['知識削除','削除入力']],'メンバー管理':[['チケット付与','付与入力'],['利用禁止','禁止入力'],['禁止解除','解除入力'],['警告追加','警告入力'],['警告確認','警告確認入力']],'荒らし設定':[['対策ON','/guard on'],['対策OFF','/guard off']],'通知設定':[['設定方法','/setup']],'ショップ管理':[['ショップを見る','ショップ'],['試算集計','利用統計']]};
if(admin&&menus[t])return panel(t,'管理者専用',menus[t].concat([['戻る','管理者パネル']]),'#503478');
const prompts={'性格入力':['/personality','新しい口調を入力'],'知識入力':['/learn','覚えさせる内容を入力'],'削除入力':['/forget','削除する知識番号を入力'],'付与入力':['/give','ユーザーIDと回数を空白で区切って入力'],'禁止入力':['/block','ユーザーIDを入力'],'解除入力':['/unblock','ユーザーIDを入力'],'警告入力':['/warn','ユーザーIDを入力'],'警告確認入力':['/warnings','ユーザーIDを入力'],'お知らせ作成':['/announce','配信する文章を入力（送信すると即配信）']};
if(admin&&prompts[t])return promptMode(u,s,...prompts[t]);
if(admin&&t==='利用統計'){const prefix='TESTBILL81_'+day('yyyyMM');const n=P.getKeys().filter(k=>k.startsWith(prefix)).reduce((sum,k)=>sum+get(k,0),0);return '本日の全体利用：'+get('TOTAL'+day(),0)+' / '+TOTAL+'回\n今月の後払い試算合計：'+n*12+'円（請求なし）';}
if(t.startsWith('/')){if(priv)C.remove(mode);return command(t,u,s)||'不明なコマンドです。「メニュー」を送ってください。';}
if(priv){const m=C.get(mode);if(m){C.remove(mode);return command(m+' '+t,u,s);}}return '';}

// v7 additions. Financial operations are simulations only.
function privateSend(u,r){return line('push',{to:u,messages:[typeof r==='string'?{type:'text',text:r.slice(0,4500)}:r]});}
function vmenu(a){return panel('CLASS AI 10.0','機能を選んでください',[['🤖 AI・勉強','AIメニュー'],['📚 学校生活','学校メニュー'],['☀️ 天気・防災','天気メニュー'],['🛠 便利ツール','便利メニュー'],['🎲 お楽しみ','お楽しみ'],['🛒 ショップ','ショップ'],['👤 マイページ','マイページ'],['📢 お知らせ','お知らせ一覧'],['✉️ お問い合わせ','問い合わせ入力'],...(a?[['管理者パネル','管理者パネル']]:[])],'#163C64');}
function vroute(t,u,s){const a=u===P.getProperty('ADMIN_ID'),priv=s.type==='user',mk='V7MODE_'+(s.groupId||s.roomId||'private')+u;const menu=(title,items)=>panel(title,'項目を選択',items.concat([['戻る','メニュー']]),'#163C64');const prompt=(cmd,msg)=>{C.put(mk,cmd,300);return msg+'（5分以内／キャンセル：メニュー）';};
if(!a&&P.getProperty('BLOCK_'+u))return t.startsWith('/')||t==='メニュー'?'BOT利用制限中':'';
if(['メニュー','/help','/menu','メンバーメニュー'].includes(t)){C.remove(mk);C.remove('MODE'+u);return vmenu(a);}
if(!a&&P.getProperty('MAINTENANCE')==='1')return t.startsWith('/')||['AIメニュー','学校メニュー','ショップ','マイページ'].includes(t)?'メンテナンス中です。':'';
const privateNames=['ショップ','/shop','マイページ','/mypage','管理者パネル','/adminhelp','購入履歴','月別明細','後払い設定','プラン選択','/plan','個人設定','問い合わせ入力','データ削除','/balance','/usage','/id','実績','ログインボーナス'];
if(!priv&&privateNames.includes(t)){if(['管理者パネル','/adminhelp'].includes(t)&&!a)return '';const r=vroute(t,u,{type:'user',userId:u});return r&&privateSend(u,r)?'':'BOTを友だち追加して個人トークで操作してください。';}
const cp=classPayRoute(t,u,s);if(cp!==null)return cp;
const payment=paymentRoute9(t,u,s);if(payment!==null)return payment;
if(priv&&['プラン選択','/plan','後払い設定'].includes(t))return panel('利用プラン','現在：'+plan8(u)+'\n無料：1日20回答＋チケット。後払い：最初から1回答12円の試算、月96円まで。実際の請求なし。',[['無料プラン','無料プラン確認'],['後払いプラン','後払いプラン確認'],['月別明細','月別明細'],['戻る','マイページ']],'#16754A');
if(priv&&['無料プラン確認','後払いプラン確認'].includes(t)){const post=t==='後払いプラン確認';C.put('PLANCONF81_'+u,post?'postpaid':'free',300);return panel('プラン変更の確認',post?'無料枠とチケットは消費せず、最初の回答から12円を試算。月96円上限。請求なし。':'今後は無料枠とチケットを使用。過去の試算額は維持。',[['変更を確定','プラン変更確定'],['キャンセル','プラン変更取消']],'#16754A');}
if(priv&&t==='プラン変更取消'){C.remove('PLANCONF81_'+u);return '変更を取り消しました。';}
if(priv&&t==='プラン変更確定')return lock(()=>{const v=C.get('PLANCONF81_'+u);if(!['free','postpaid'].includes(v))return '確認期限切れ。プラン選択からやり直してください。';if(C.get('BUSY'+u))return 'AI回答中です。終了後に再試行してください。';P.setProperty('PLAN81_'+u,v);C.remove('PLANCONF81_'+u);return plan8(u)+'に変更しました。実際の請求なし。';});
if(['試算開始','試算停止','試算開始確認'].includes(t))return '新しい「プラン選択」を利用してください。';
if(t==='AIメニュー')return menu('AI・勉強',[['AIに質問','AIに質問'],['テスト対策','テスト対策'],['AIモード','AIモード'],['個人回答設定','個人設定'],['記憶リセット','/reset']]);
if(t==='便利メニュー')return menu('便利ツール',[['翻訳','翻訳する'],['計算','計算する'],['ニュース','/news']]);
if(t==='学校メニュー')return menu('学校生活',[['時間割','時間割'],['宿題・提出物','宿題'],['行事までの日数','カウントダウン'],['投票','投票']]);
if(t==='時間割')return get('SCHEDULE7',[]).join('\n')||'時間割は未登録です。';
if(t==='宿題')return get('HOMEWORK7',[]).filter(x=>x.date>=day('yyyy-MM-dd')).map(x=>x.date+' '+x.text).join('\n')||'提出物は未登録です。';
if(t==='カウントダウン')return get('EVENTS7',[]).filter(x=>x.date>=day('yyyy-MM-dd')).map(x=>x.text+'：あと'+Math.round((Date.parse(x.date)-Date.parse(day('yyyy-MM-dd')))/86400000)+'日').join('\n')||'行事は未登録です。';
if(t==='投票'){const p=get('POLL7',null);if(!p)return '投票はありません。';return menu(p.title,p.options.map((x,i)=>[x,'投票 '+p.id+' '+i]).concat([['集計','投票結果']]));}
if(t==='投票結果'){const p=get('POLL7',null);return p?p.options.map((x,i)=>x+'：'+(p.counts[i]||0)+'票').join('\n'):'投票なし';}
if(/^投票 \S+ \d+$/.test(t))return lock(()=>{const [,id,n]=t.split(' '),p=get('POLL7',null),i=Number(n);if(!p||p.id!==id||i>=p.options.length)return '投票終了';const k='VOTE7_'+id+'_'+Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,u+P.getProperty('WEBHOOK_KEY')));if(P.getProperty(k))return '投票済み';p.counts[i]=(p.counts[i]||0)+1;put('POLL7',p);P.setProperty(k,'1');return '投票しました。選択内容は公開しません。';});
if(t==='AIモード')return menu('AIモード',['通常','勉強','プログラミング','雑談'].map(x=>[x,'AIモード '+x]));
if(/^AIモード (通常|勉強|プログラミング|雑談)$/.test(t)){P.setProperty('AIMODE7_'+u,t.split(' ')[1]);return 'AIモードを変更しました。';}
if(t==='個人設定')return menu('個人設定',[['AI回答を個人に送る','個人回答 ON'],['通常回答','個人回答 OFF'],['提出物通知ON','通知 ON'],['提出物通知OFF','通知 OFF'],['データ削除','データ削除']]);
if(priv&&/^(個人回答|通知) (ON|OFF)$/.test(t)){const [k,v]=t.split(' ');P.setProperty((k==='通知'?'NOTIFY7_':'PRIVATE7_')+u,v);return '設定しました。';}
if(t==='AIに質問'||t==='翻訳する'||t==='計算する'||t==='テスト対策'||t==='地域を入力')return prompt({'AIに質問':'/ai','翻訳する':'/translate','計算する':'/calc','テスト対策':'/study','地域を入力':'/weather'}[t], '内容を入力してください。グループでは入力内容は公開されます。');
if(t==='お知らせ一覧')return get('NEWS7',[]).join('\n\n')||'お知らせなし';
if(t==='問い合わせ入力'&&priv)return prompt('/contact','要望・不具合を入力（個人情報は書かないでください）');
if(priv&&t.startsWith('/contact ')){const admin=P.getProperty('ADMIN_ID');return admin&&privateSend(admin,'お問い合わせ（匿名表示）\n'+t.slice(9,1000))?'送信しました。':'送信失敗';}
if(t==='ログインボーナス'&&priv)return lock(()=>{const k='BONUS7_'+u;if(P.getProperty(k)===day())return '本日は受取済み';P.setProperty(k,day());put('TICKET_'+u,get('TICKET_'+u,0)+1);return '無料チケット1回獲得！';});
if(t==='実績'&&priv){const n=get('M'+day('yyyyMM')+u,0);return '今月の称号：'+(n>=100?'AIマスター':n>=20?'AI愛用者':'初心者')+'\n利用 '+n+'回';}
if(t==='購入履歴'&&priv)return get('ORDERS7_'+u,[]).map(x=>x).join('\n')||'テスト購入履歴なし';
if(priv&&/^試算 (10|30|50|100|200|500)$/.test(t)){const n=Number(t.split(' ')[1]);return menu('テスト購入確認 '+n+'回',[['無料テスト購入','テスト購入 '+n]]);}
if(priv&&/^テスト購入 (10|30|50|100|200|500)$/.test(t))return lock(()=>{const n=Number(t.split(' ')[1]),k='ORDERS7_'+u,arr=get(k,[]);if(arr.some(x=>x.startsWith(day())))return 'テスト購入は1日1回まで';arr.unshift(day()+' '+n+'回／'+({10:100,30:280,50:450,100:800,200:1500,500:3500}[n])+'円（試算・請求なし）');put(k,arr.slice(0,30));put('TICKET_'+u,get('TICKET_'+u,0)+n);return 'テストチケットを付与しました。請求なし。';});
if(t==='データ削除'&&priv)return menu('確認：会話・設定を削除（試算明細は維持）',[['削除する','削除確定']]);
if(t==='削除確定'&&priv){lock(()=>P.getKeys().filter(k=>k.endsWith(u)&&/^(AIMODE7_|PRIVATE7_|NOTIFY7_|ORDERS7_|TESTPOST_|PLAN8_|M\d{6})/.test(k)).forEach(k=>P.deleteProperty(k)));C.remove('Hprivate'+u);C.remove('H'+P.getProperty('GROUP_ID')+u);return '個人設定・登録グループと個人の会話キャッシュを削除しました。利用制限・チケット・日次枠・投票済み記録は維持します。';}
if(t==='マイページ'&&priv)return menu(command('/balance',u,s)+'\n後払い試算 '+get('TESTBILL81_'+day('yyyyMM')+u,0)*12+'円',[['プラン選択','プラン選択'],['ログインボーナス','ログインボーナス'],['実績','実績'],['購入履歴','購入履歴'],['月別明細','月別明細'],['個人設定','個人設定']]);
if(t==='管理者パネル'||t==='/adminhelp'){if(!a||!priv)return '';return menu('管理者パネル',[['従来の管理設定','従来管理'],['学校データ管理','学校管理'],['メンテナンスON','/maintenance on'],['メンテナンスOFF','/maintenance off'],['障害履歴','障害履歴'],['お知らせ登録','お知らせ入力']]);}
if(a&&priv){if(t==='従来管理')return adminPanel();if(t==='学校管理')return menu('学校データ管理',[['時間割追加','時間割入力'],['宿題追加','宿題入力'],['行事追加','行事入力'],['投票作成','投票入力'],['学校データ初期化','学校初期化確認']]);const ps={'時間割入力':['/schedule','曜日と時間割を入力'],'宿題入力':['/homework','YYYY-MM-DD 宿題内容'],'行事入力':['/event','YYYY-MM-DD 行事名'],'投票入力':['/poll','質問 | 選択肢1 | 選択肢2'],'お知らせ入力':['/notice','お知らせ本文']};if(ps[t])return prompt(...ps[t]);if(t==='学校初期化確認')return menu('学校データを削除しますか？',[['削除','/schoolclear']]);if(t==='/schoolclear'){['SCHEDULE7','HOMEWORK7','EVENTS7','POLL7'].forEach(k=>P.deleteProperty(k));return '削除しました';}if(/^\/maintenance (on|off)$/.test(t)){P.setProperty('MAINTENANCE',t.endsWith('on')?'1':'0');return '変更しました';}if(t==='障害履歴')return P.getProperty('ERROR7')||'記録なし';if(/^\/(schedule|homework|event|poll|notice) /.test(t)){const i=t.indexOf(' '),c=t.slice(0,i),v=t.slice(i+1).slice(0,300);return lock(()=>{if(c==='/poll'){const [title,...options]=v.split('|').map(x=>x.trim());if(!title||options.length<2||options.length>6||options.some(x=>!x||x.length>40))return '選択肢は2〜6個、各40文字以内';put('POLL7',{id:Utilities.getUuid(),title,options,counts:options.map(()=>0)});}else{const k={'/schedule':'SCHEDULE7','/homework':'HOMEWORK7','/event':'EVENTS7','/notice':'NEWS7'}[c],arr=get(k,[]);if(c==='/homework'||c==='/event'){const m=v.match(/^(\d{4}-\d{2}-\d{2}) (.+)$/);if(!m||!Number.isFinite(Date.parse(m[1]))||new Date(m[1]).toISOString().slice(0,10)!==m[1])return '日付をYYYY-MM-DDで入力';arr.push({date:m[1],text:m[2]});}else arr.push(v);put(k,arr.slice(-20));}return '登録しました。';});}}
const pending=C.get(mk);if(pending&&!t.startsWith('/')){C.remove(mk);return vroute(pending+' '+t,u,s);}if(t.startsWith('/'))C.remove(mk);
if(/^\/(ai|study|translate) /.test(t)){if(P.getProperty('AI_DISABLED'))return 'AI停止中';const q=t.slice(t.indexOf(' ')+1),mode=P.getProperty('AIMODE7_'+u)||'通常',r=ai('モード：'+mode+'\n'+(t.startsWith('/study')?'理解を助ける練習問題と解説：':t.startsWith('/translate')?'日本語なら英語、それ以外は日本語へ翻訳：':'')+q,u,'H'+(s.groupId||s.roomId||'private')+u);if(r.startsWith('AIエラー'))P.setProperty('ERROR7',day('yyyy/MM/dd HH:mm')+' '+r);if(!priv&&P.getProperty('PRIVATE7_'+u)==='ON')return privateSend(u,r)?'':'個人送信失敗。友だち追加を確認してください。';return r;}
return panelRoute(t,u,s);}
function homeworkReminder(){const tomorrow=Utilities.formatDate(new Date(Date.now()+86400000),'Asia/Tokyo','yyyy-MM-dd'),items=get('HOMEWORK7',[]).filter(x=>x.date===tomorrow);if(!items.length)return;for(const k of P.getKeys().filter(k=>k.startsWith('NOTIFY7_')&&P.getProperty(k)==='ON')){const u=k.slice(8),sent='REMINDER7_'+u;if(P.getProperty(sent)!==tomorrow&&privateSend(u,'明日の提出物\n'+items.map(x=>x.text).join('\n')))P.setProperty(sent,tomorrow);}}

function plan8(u){return P.getProperty('PLAN81_'+u)==='postpaid'?'後払い（試算）':'無料';}

function testStripe() {
  const key = PropertiesService
    .getScriptProperties()
    .getProperty("STRIPE_SECRET_KEY");

  if (!key || !key.startsWith("sk_test_")) {
    throw new Error("テストAPIキーを確認してください");
  }

  const res = UrlFetchApp.fetch(
    "https://api.stripe.com/v1/balance",
    {
      method: "get",
      headers: {
        Authorization: "Bearer " + key
      },
      muteHttpExceptions: true
    }
  );

  Logger.log("HTTP: " + res.getResponseCode());

  if (res.getResponseCode() === 200) {
    Logger.log("Stripe接続成功！");
  } else {
    Logger.log("Stripe接続失敗");
  }
}


// Stripe sandbox only. Never accepts live keys or creates real charges.
const PACK9={10:100,30:280,50:450,100:800,200:1500,500:3500};
function stripe9(path,fields,idempotency){
 const key=P.getProperty('STRIPE_SECRET_KEY');
 if(P.getProperty('PAYMENT_MODE')!=='test'||!key||!key.startsWith('sk_test_'))throw Error('Sandbox configuration required');
 const headers={Authorization:'Bearer '+key};if(idempotency)headers['Idempotency-Key']=idempotency;
 const opt={method:fields?'post':'get',headers,muteHttpExceptions:true};
 if(fields){opt.contentType='application/x-www-form-urlencoded';opt.payload=Object.entries(fields).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&');}
 const res=UrlFetchApp.fetch('https://api.stripe.com/v1/'+path,opt);
 if(res.getResponseCode()>=300){
    let err={};
    try{err=JSON.parse(res.getContentText()).error||{};}catch(e){}
    const code=String(err.code||err.type||'unknown');
    const param=String(err.param||'none');
    console.log('Stripe error: '+JSON.stringify({code,param,message:err.message}));
    throw Error('Stripe HTTP '+res.getResponseCode()+' / '+code+' / param: '+param);
  }
 const data=JSON.parse(res.getContentText());if(data.livemode!==false)throw Error('Not a sandbox object');return data;
}
function paymentRoute9(t,u,s){
 if(s.type!=='user')return /^(購入 |試算 |テスト購入 |支払い確認)/.test(t)?'個人トークで操作してください。':null;
 if(t==='ショップ'||t==='/shop')return panel('Stripe テストショップ','実際のお金は動きません。',[...Object.keys(PACK9).map(n=>[n+'回 / '+PACK9[n]+'円','購入 '+n]),['支払い確認','支払い確認'],['テスト残高','テスト残高'],['購入履歴','購入履歴'],['戻る','メニュー']],'#16754A');
 if(/^(試算 |テスト購入 )/.test(t))return '新しいショップから購入してください。';
 if(/^購入 (10|30|50|100|200|500)$/.test(t)){
  try{const n=Number(t.split(' ')[1]);const order=Utilities.getUuid();
   const session=stripe9('checkout/sessions',{'mode':'payment','success_url':'https://example.com/?payment=complete','cancel_url':'https://example.com/?payment=cancel','line_items[0][price_data][currency]':'jpy','line_items[0][price_data][unit_amount]':PACK9[n],'line_items[0][price_data][product_data][name]':'Class AI TEST '+n+' tickets','line_items[0][quantity]':1,'metadata[order]':order},order);
   if(!session.id||!session.url||!session.url.startsWith('https://checkout.stripe.com/'))throw Error('Invalid session');
   put('PAY9_'+session.id,{u,n,amount:PACK9[n],order,created:Date.now(),state:'pending'});
   return 'テスト決済（請求なし）\n'+session.url+'\n完了後「支払い確認」を送信してください。';
  }catch(e){return '決済ページ作成失敗：'+e.message;}
 }
 if(t==='テスト残高')return '決済テスト残高：'+P.getKeys().filter(k=>k.startsWith('PAY9_')).map(k=>get(k,null)).filter(o=>o&&o.u===u&&o.state==='paid').reduce((a,o)=>a+o.remaining,0)+'回（AI利用には未接続）';
 if(t==='支払い確認') {try{return reconcile9(u);}catch(e){return '確認失敗。再試行してください。';}}
 if(t==='購入履歴')return P.getKeys().filter(k=>k.startsWith('PAY9_')).map(k=>get(k,null)).filter(o=>o&&o.u===u).sort((a,b)=>b.created-a.created).slice(0,20).map(o=>o.n+'回 / '+o.amount+'円 / '+o.state+'（テスト）').join('\n')||'購入履歴なし';
 return null;
}
// Sandbox credits are separate from existing tickets. One property stores both the credit and fulfillment state.
function reconcile9(user){let count=0;const keys=P.getKeys().filter(k=>k.startsWith('PAY9_'));
 for(const k of keys){const o=get(k,null);if(!o||o.state!=='pending'||(user&&o.u!==user))continue;
  const x=stripe9('checkout/sessions/'+encodeURIComponent(k.slice(5)));
  if(x.payment_status==='paid'&&x.status==='complete'&&x.amount_total===o.amount&&x.currency==='jpy'&&x.metadata?.order===o.order){
   const changed=lock(()=>{const current=get(k,null);if(!current||current.state!=='pending')return false;current.state='paid';current.remaining=current.n;put(k,current);return true;});if(changed)count++;
  }else if(x.status==='expired')lock(()=>{const current=get(k,null);if(current&&current.state==='pending'){current.state='expired';put(k,current);}});
 }return count?'テスト決済確認：'+count+'件。テスト残高に反映しました。':'新しい支払い完了はありません。';
}
function checkPayments9(){try{reconcile9(null);}catch(e){console.log('Payment check failed');}}
function setupPayments9(){if(P.getProperty('PAYMENT_MODE')!=='test')throw Error('Test only');ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='checkPayments9').forEach(t=>ScriptApp.deleteTrigger(t));ScriptApp.newTrigger('checkPayments9').timeBased().everyMinutes(5).create();}
// CLASS Pay: isolated simulation, never real money or AI credits.
function classPayRoute(t,u,s){
 if(!['ショップ','/shop','CLASS Pay残高','CLASS Pay履歴','CLASS Pay集計'].includes(t))return null;
 if(s.type!=='user')return '個人トークで操作してください。';
 if(t==='CLASS Pay集計'){if(u!==P.getProperty('ADMIN_ID'))return '管理者専用';const a=P.getKeys().filter(k=>k.startsWith('CP_ORDER_')).map(k=>get(k,null)).filter(x=>x&&x.state==='simulated');return 'テスト集計：'+a.length+'件 / '+a.reduce((n,x)=>n+x.amount,0)+'円相当（入金なし）';}
 const a=P.getKeys().filter(k=>k.startsWith('CP_ORDER_')).map(k=>get(k,null)).filter(x=>x&&x.u===u&&x.state==='simulated');
 if(t==='CLASS Pay残高')return 'CLASS Pay テスト残高：'+a.reduce((n,x)=>n+x.n,0)+'回（AI未接続）';
 if(t==='CLASS Pay履歴')return a.slice(-20).map(x=>x.n+'回 / '+x.amount+'円相当 / テスト完了').join('\n')||'履歴なし';
 const token=Utilities.getUuid()+Utilities.getUuid();C.put('CP_SESSION_'+token,u,600);
 return 'CLASS Pay テストショップ（請求なし）\n'+ScriptApp.getService().getUrl()+'?shop=1#'+token+'\n有効期限10分。URLを共有しないでください。\n残高：CLASS Pay残高\n履歴：CLASS Pay履歴';
}
function cpUser_(token){if(typeof token!=='string'||!/^[a-f0-9-]{72}$/i.test(token))throw Error('無効なセッション');const u=C.get('CP_SESSION_'+token);if(!u)throw Error('LINEからショップを開き直してください');return u;}
function cpCreate(token,n){const u=cpUser_(token);if(!Object.prototype.hasOwnProperty.call(PACK9,String(n)))throw Error('商品が不正です');return lock(()=>{const old=C.get('CP_ORDER_SESSION_'+token);if(old){const x=get('CP_ORDER_'+old,null);if(x&&x.u===u)return {id:old,n:x.n,amount:x.amount,state:x.state};}const id=Utilities.getUuid();const x={u,n:Number(n),amount:PACK9[n],state:'pending',created:Date.now()};put('CP_ORDER_'+id,x);C.put('CP_ORDER_SESSION_'+token,id,600);return {id,n:x.n,amount:x.amount,state:x.state};});}
function cpComplete(token,id){const u=cpUser_(token);if(typeof id!=='string'||! /^[a-f0-9-]{36}$/i.test(id))throw Error('注文が不正です');const r=lock(()=>{const k='CP_ORDER_'+id,x=get(k,null);if(!x||x.u!==u||Date.now()-x.created>600000)throw Error('注文期限切れ');if(x.state==='simulated')return {n:x.n,changed:false};if(x.state!=='pending')throw Error('注文状態が不正です');x.state='simulated';put(k,x);return {n:x.n,changed:true};});if(r.changed){try{push(u,'CLASS Pay テスト完了：'+r.n+'回（請求なし・AI未接続）');}catch(e){}}return r;}
