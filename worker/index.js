const SOURCES=[
  {name:'Cointelegraph',url:'https://cointelegraph.com/rss'},
  {name:'CoinDesk',url:'https://www.coindesk.com/arc/outboundfeeds/rss/'},
  {name:'Decrypt',url:'https://decrypt.co/feed'},
  {name:'Bitcoin Magazine',url:'https://bitcoinmagazine.com/feed'},
  {name:'The Block',url:'https://www.theblock.co/rss.xml'},
  {name:'Unchained',url:'https://unchainedcrypto.com/feed/'},
  {name:'AMBCrypto',url:'https://ambcrypto.com/feed/'},
  {name:'NewsBTC',url:'https://www.newsbtc.com/feed/'},
  {name:'U.Today',url:'https://u.today/rss'},
  {name:'Crypto Briefing',url:'https://cryptobriefing.com/feed/'},
  {name:'Blockworks',url:'https://blockworks.co/feed'},
  {name:'CryptoPotato',url:'https://cryptopotato.com/feed/'},
  {name:'CoinGape',url:'https://coingape.com/feed/'}
];
const F=SOURCES.map(function(s){return s.url;});
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Content-Type':'application/json','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'};
function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function decodeEntities(s){
  if(!s) return '';
  // Decode numeric entities (&#39; &#x27;)
  s = s.replace(/&#(\d+);/g, function(_, n){ try{ return String.fromCodePoint(parseInt(n,10)); }catch(e){ return _; } });
  s = s.replace(/&#x([0-9a-fA-F]+);/g, function(_, n){ try{ return String.fromCodePoint(parseInt(n,16)); }catch(e){ return _; } });
  // Decode named entities
  const entities = {'amp':'&','lt':'<','gt':'>','quot':'"','apos':"'",'nbsp':' ','mdash':'—','ndash':'–','hellip':'…','rsquo':'’','lsquo':'‘','rdquo':'”','ldquo':'“','bull':'•','copy':'©','reg':'®','trade':'™'};
  s = s.replace(/&([a-zA-Z]+);/g, function(m, name){ return entities[name.toLowerCase()] !== undefined ? entities[name.toLowerCase()] : m; });
  return s;
}
function j(d,s,noCache,cacheSec){s=s||200;const cc=noCache?'no-store':'public, max-age='+(cacheSec!=null?cacheSec:300);return new Response(JSON.stringify(d),{status:s,headers:{...CORS,'Cache-Control':cc}});}
async function cacheGet(k){try{if(!globalThis.SUBSCRIBERS)return null;const v=await globalThis.SUBSCRIBERS.get('cache:'+k);if(v)return JSON.parse(v);}catch(e){}return null;}
async function cachePut(k,d,ttl){try{if(!globalThis.SUBSCRIBERS)return;await globalThis.SUBSCRIBERS.put('cache:'+k,JSON.stringify(d),{expirationTtl:ttl||60});}catch(e){}}
function cat(title,desc){const t=((title||'')+' '+(desc||'')).toLowerCase();if(/bitcoin|btc/.test(t))return'bitcoin';if(/ethereum|eth\b|ether/.test(t))return'ethereum';if(/solana|sol\b/.test(t))return'solana';if(/defi|dex|yield|liquidity|amm|staking/.test(t))return'defi';if(/nft|tokeniz/.test(t))return'nft';if(/regulat|sec|cftc|law|legal|court|sue|ban|policy/.test(t))return'regulation';if(/market|price|surge|rally|crash|etf|stock|trade/.test(t))return'markets';return'general';}
function tag(xml,t){const m=xml.match(new RegExp('<'+t+'[^>]*>([\\s\\S]*?)</'+t+'>','i'));return m?m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').trim():'';}
function tagAttr(xml,t,attr){const m=xml.match(new RegExp('<'+t+'[^>]*\\b'+attr+'="([^"]*)"','i'));return m?m[1].trim():'';}
function atomLink(xml){const alt=xml.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i)||xml.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["']/i);if(alt)return alt[1].trim();return tagAttr(xml,'link','href');}
async function rss(){
  const o=[],seen=new Set();
  await Promise.all(F.map(async function(u){
    try{
      const ctrl=new AbortController();const tid=setTimeout(function(){ctrl.abort();},8000);const r=await fetch(u,{headers:{'User-Agent':'ChainPlus/1.0'},signal:ctrl.signal});clearTimeout(tid);
      if(!r.ok)return;
      const x=await r.text();
      const channelTitleMatch=x.match(/<channel>[\s\S]*?<title>([\s\S]*?)<\/title>/i);
      const channelTitle=channelTitleMatch?decodeEntities(channelTitleMatch[1].trim()):'';
      const items=x.match(/<(?:item|entry)[\s\S]*?<\/(?:item|entry)>/gi)||[];
      items.forEach(function(it){
        const t=decodeEntities(tag(it,'title')),l=tag(it,'link')||tag(it,'guid')||atomLink(it),rawDesc=decodeEntities(tag(it,'description')||tag(it,'content:encoded')||tag(it,'summary')||tag(it,'content')),p=tag(it,'pubDate')||tag(it,'published')||tag(it,'updated');
        if(!t||!l||seen.has(l))return;seen.add(l);
        // Clean description: strip HTML, remove repeated title/source/publisher, collapse whitespace
        let desc=rawDesc.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
        const src=new URL(u).hostname.replace(/^www\./,'');
        // Remove leading publisher name (e.g. "Bitcoin Magazine" from bitcoinmagazine.com)
        // Publisher names to try removing from description start
        const pubNames=channelTitle?[channelTitle]:[];
        pubNames.push(src.split('.')[0]);
        for(const pn of pubNames){
          const pnVariants=[pn, pn.charAt(0).toUpperCase()+pn.slice(1)];
          for(const pv of pnVariants){
            if(desc.toLowerCase().startsWith(pv.toLowerCase()+' ')){desc=desc.slice(pv.length).trim();}
            else if(desc.toLowerCase()===pv.toLowerCase()){desc='';}
          }
        }
        // Remove repeated title from description
        if(desc.toLowerCase().indexOf(t.toLowerCase())===0){desc=desc.slice(t.length).trim();}
        // Remove "Publisher — headline" or "Publisher: headline" patterns
        desc=desc.replace(new RegExp('^'+src.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s*[—–:-]?\\s*','gi'),'').trim();
        // Remove duplicate title occurrences anywhere in description
        desc=desc.replace(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),'').trim();
        // Remove leading "Source:" or publisher-like prefixes (capitalized words followed by space at start)
        desc=desc.replace(/^[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?\s*[—–-]\s*/,'').trim();
        // Remove "This post [title] first appeared on..." and similar attribution suffixes
        desc=desc.replace(/\s*This post\s+.*?\s+first appeared on\s+[^.]*\./gi,'').trim();
        desc=desc.replace(/\s*This post first appeared on\s+[^.]*\./gi,'').trim();
        desc=desc.replace(/\s*This article (first )?appeared on\s+[^.]*\./gi,'').trim();
        desc=desc.replace(/\s*Originally (published|appeared) on\s+[^.]*\./gi,'').trim();
        // Remove "and is written by..." / "by Author Name" trailing attribution
        desc=desc.replace(/\s*and is written by\s+[^.]*\.?$/gi,'').trim();
        desc=desc.replace(/\s*written by\s+[^.]*\.?$/gi,'').trim();
        desc=desc.replace(/\s*Written by\s+[^.]*\.?$/gi,'').trim();
        // Remove any remaining trailing "Source: X" or "via X" patterns
        desc=desc.replace(/\s*(via|source:)\s+[^.]*\.?$/gi,'').trim();
        // Remove trailing fragments that are just publisher name
        desc=desc.replace(/\s+(Bitcoin Magazine|CoinDesk|CoinTelegraph|Decrypt|The Block)\s*$/gi,'').trim();
        // Aggressive: remove everything from "first appeared on" to end of string
        desc=desc.replace(/\s*first appeared on\s+.*$/gi,'').trim();
        // Aggressive: remove everything from "written by" to end of string
        desc=desc.replace(/\s+written by\s+.*$/gi,'').trim();
        // Remove duplicate sentences (same sentence appearing twice)
        const sentences = desc.split(/(?<=[.!?])\s+/);
        const uniqueSentences = [];
        const seenSentences = new Set();
        for(const s of sentences){
          const key = s.toLowerCase().replace(/\s+/g,' ').trim();
          if(key && !seenSentences.has(key)){ seenSentences.add(key); uniqueSentences.push(s); }
        }
        desc = uniqueSentences.join(' ').trim();
        // Final cleanup
        desc=desc.replace(/\s+/g,' ').trim().slice(0,300);
        o.push({title:t,description:desc,link:l,source:src,pubDate:p,category:cat(t,desc)});
      });
    }catch(e){}
  }));
  o.sort(function(a,b){return new Date(b.pubDate||0)-new Date(a.pubDate||0);});
  return o;
}
function trend(arts){
  const st=new Set(['the','a','an','here','rules','gmail','search','says','said','new','just','now','how','why','what','when','where','who','after','before','amid','over','under','into','onto','upon','about','above','below','between','through','during','without','within','against','among','toward','towards','across','behind','beyond','beside','besides','despite','except','including','regarding','concerning','following','like','unlike','per','via','plus','minus','billion','million','trillion','thousand','hundred','north','south','east','west','stock','price','token','tokens','crypto','bitcoin','ethereum','solana','coin','coins','market','markets','news','update','updates','report','reports','says','said','just','now','and','or','but','in','on','at','to','for','of','with','by','is','are','was','were','this','that','these','those','from','into','has','have','says','said','new','says','just','now','how','why','what','when','where','who','will','can','may','could','should','would','been','being','more','most','also','than','then','its','it','he','she','they','we','you','our','their','your','my','his','her','not','no','do','does','did','done','get','gets','got','make','makes','made','take','takes','took','come','comes','came','go','goes','went','see','sees','saw','know','knows','knew','think','thinks','thought','look','looks','looked','want','wants','wanted','give','gives','gave','use','uses','used','find','finds','found','tell','tells','told','ask','asks','asked','work','works','worked','seem','seems','seemed','feel','feels','felt','try','tries','tried','leave','leaves','left','call','calls','called','keep','keeps','kept','let','lets','begin','begins','began','show','shows','showed','hear','hears','heard','play','plays','played','run','runs','ran','move','moves','moved','like','likes','liked','live','lives','lived','believe','believes','believed','hold','holds','held','bring','brings','brought','happen','happens','happened','write','writes','wrote','provide','provides','provided','sit','sits','sat','stand','stands','stood','lose','loses','lost','pay','pays','paid','meet','meets','met','include','includes','included','continue','continues','continued','set','sets','learn','learns','learned','change','changes','changed','lead','leads','led','understand','understands','understood','watch','watches','watched','follow','follows','followed','stop','stops','stopped','create','creates','created','speak','speaks','spoke','read','reads','read','allow','allows','allowed','add','adds','added','spend','spends','spent','grow','grows','grew','open','opens','opened','walk','walks','walked','offer','offers','offered','remember','remembers','remembered','love','loves','loved','consider','considers','considered','appear','appears','appeared','buy','buys','bought','wait','waits','waited','serve','serves','served','die','dies','died','send','sends','sent','expect','expects','expected','build','builds','built','stay','stays','stayed','fall','falls','fell','cut','cuts','cut','reach','reaches','reached','kill','kills','killed','remain','remains','remained']);
  const c={};
  // Extract single words
  arts.forEach(function(a){
    const words=(a.title||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/);
    words.forEach(function(w,i){
      if(w.length<4||st.has(w))return;
      c[w]=(c[w]||0)+1;
      // Also extract bigrams for richer topics
      if(i>0){
        const prev=words[i-1];
        if(prev.length>=4&&!st.has(prev)){
          const bg=prev+' '+w;
          c[bg]=(c[bg]||0)+0.5;
        }
      }
    });
  });
  // Sentiment keywords
  const bullWords=['surge','rally','gain','rise','soar','jump','bull','up','high','record','growth','profit','win','success','recover','rebound','surges','surged','rising','gains','soars','soared','jumps','jumped','wins','winning','recovery','rebounding'];
  const bearWords=['crash','drop','fall','decline','loss','bear','down','low','hack','scam','fraud','ban','sue','lawsuit','fear','panic','collapse','plunge','tank','crashes','crashed','dropping','dropped','falls','falling','declines','declined','losses','bears','banning','banned','sues','sued','fears','panics','collapses','collapsed','plunges','plunged','tanks','tanked','hacks','hacked','scams'];
  function sentimentFor(word){
    const wl=word.toLowerCase();
    const tokens=wl.split(/[^a-z]+/).filter(Boolean);
    // Check exact token match first, then stem-based regex for inflected forms
    if(bullWords.some(function(b){return tokens.indexOf(b)>=0;}))return'bullish';
    if(bearWords.some(function(b){return tokens.indexOf(b)>=0;}))return'bearish';
    // Stem fallback: only match if token equals stem or stem + common suffix (s/ed/ing)
    const bullStems=['surge','rally','gain','rise','soar','jump','bull','high','record','growth','profit','win','success','recover','rebound','up'];
    const bearStems=['crash','drop','fall','decline','loss','bear','hack','scam','fraud','ban','sue','fear','panic','collapse','plunge','tank','low','down'];
    const suffixes=['','s','ed','ing','er','ers','est'];
    if(tokens.some(function(t){return bullStems.some(function(st){return suffixes.some(function(suf){return t===st+suf;});});}))return'bullish';
    if(tokens.some(function(t){return bearStems.some(function(st){return suffixes.some(function(suf){return t===st+suf;});});}))return'bearish';
    return'neutral';
  }
  // Time-based seed for rotation
  const seed=new Date().getHours()+new Date().getDate()*24+new Date().getMonth()*744+new Date().getFullYear()*8928;
  function seededShuffle(arr){
    let s=seed;
    const out=arr.slice();
    for(let i=out.length-1;i>0;i--){
      s=(s*9301+49297)%233280;
      const j=Math.floor((s/233280)*(i+1));
      const t=out[i];out[i]=out[j];out[j]=t;
    }
    return out;
  }
  const JUNK=/^(week|weeks|back|year|years|day|days|month|months|today|yesterday|tomorrow|first|last|next|one|two|three|four|five|six|seven|eight|nine|ten|best|top|big|major|more|most|less|still|even|amid|under|over|new|says|said)$/;
  const entries=Object.entries(c).filter(function(e){const isBg=e[0].includes(' ');if(JUNK.test(e[0]))return false;if(isBg&&e[0].split(' ').some(function(w){return JUNK.test(w);}))return false;return isBg?e[1]>=1:e[1]>=2;});
  // Sort by count desc, then shuffle within tiers for variety
  const sorted=entries.sort(function(a,b){return b[1]-a[1];});
  // Shuffle within equal-count tiers for variety while preserving frequency ranking
  const tiers={};
  sorted.forEach(function(e){const k=Math.round(e[1]);if(!tiers[k])tiers[k]=[];tiers[k].push(e);});
  const tierKeys=Object.keys(tiers).sort(function(a,b){return Number(b)-Number(a);});
  let ordered=[];
  tierKeys.forEach(function(k){ordered=ordered.concat(seededShuffle(tiers[k]));});
  // Dedupe: skip bigrams whose component words already appear as standalone topics
  const seenWords=new Set(ordered.filter(function(e){return !e[0].includes(' ');}).map(function(e){return e[0];}));
  const deduped=ordered.filter(function(e){
    if(!e[0].includes(' '))return true;
    const parts=e[0].split(' ');
    // Keep bigram only if at least one part isn't already a standalone topic
    return parts.some(function(p){return !seenWords.has(p);});
  });
  return deduped.slice(0,10).map(function(e){
    const word=e[0];
    const isBigram=word.includes(' ');
    const topic=isBigram?word.split(' ').map(function(w){return w.charAt(0).toUpperCase()+w.slice(1);}).join(' '):word.charAt(0).toUpperCase()+word.slice(1);
    const heads=arts.filter(function(a){return (a.title||'').toLowerCase().includes(word.split(' ')[0]);}).slice(0,5);
    const headText=heads.map(function(a){return (a.title||'')+' '+(a.description||'');}).join(' ');
    return{topic:topic,count:Math.round(e[1]*10)/10,sentiment:sentimentFor(headText),recentHeadlines:heads.slice(0,2).map(function(a){return a.title;})};
  });
}
const DISPOSABLE=new Set(['mailinator.com','guerrillamail.com','tempmail.com','throwaway.email','fakeinbox.com','trashmail.com','yopmail.com','sharklasers.com','guerrillamailblock.com','grr.la','dispostable.com','mailnesia.com','maildrop.cc','discard.email','temp-mail.org','getnada.com','mohmal.com','burpcollaborator.net','10minutemail.com','minutemail.com']);
function isDisposable(domain){
  if(DISPOSABLE.has(domain))return true;
  const parts=domain.split('.');
  for(let i=1;i<parts.length;i++){if(DISPOSABLE.has(parts.slice(i).join('.')))return true;}
  return false;
}
function clamp(v,lo,hi,d){v=parseInt(v,10);if(isNaN(v))v=d;return Math.max(lo,Math.min(hi,v));}
async function readJson(req){try{return await req.json();}catch(e){return null;}}
function bodyTooLarge(req){const cl=req.headers.get('Content-Length');return cl!==null&&parseInt(cl,10)>10240;}
async function hasMX(domain){
  try{
    const r=await fetch('https://cloudflare-dns.com/dns-query?name='+encodeURIComponent(domain)+'&type=MX',{headers:{'Accept':'application/dns-json'}});
    if(!r.ok)return true;
    const d=await r.json();
    return Array.isArray(d.Answer)&&d.Answer.length>0;
  }catch(e){return true;}
}
async function rateLimit(key,max,windowSec){
  // NOTE: KV get/put is not atomic, so concurrent requests can race each other and both pass under the limit.
  // Fail closed when KV is unavailable/errors: return false so callers reject the request (trading availability for security, preventing a rate-limit bypass while KV is down).
  if(!globalThis.SUBSCRIBERS)return false;
  const k='rl:'+key;
  let raw;
  try{raw=await globalThis.SUBSCRIBERS.get(k);}catch(e){return false;}
  const now=Date.now();
  let data;
  try{data=raw?JSON.parse(raw):null;}catch(e){data=null;}
  if(!data||now>data.reset){data={count:0,reset:now+windowSec*1000};}
  if(data.count>=max)return false;
  data.count++;
  try{await globalThis.SUBSCRIBERS.put(k,JSON.stringify(data),{expirationTtl:windowSec+60});}catch(e){return false;}
  return true;
}

async function siteverify(token, expectedAction, remoteIp, secret, allowedHosts){
  if(typeof token !== 'string' || token.length === 0 || token.length > 2048 || !allowedHosts || allowedHosts.length === 0) return false;
  let result;
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({
        secret: secret,
        response: token,
        remoteip: remoteIp || "",
      }),
    });
    if (!r.ok) return false;
    result = await r.json();
  } catch (e) {
    return false;
  }
  if (!result || !result.success) return false;
  if (result.action !== expectedAction) return false;
  if (!allowedHosts.includes(result.hostname)) return false;
  return true;
}

async function handle(req, env){
  // ES module format: env contains bindings
  if(env){
    if(env.SUBSCRIBERS) globalThis.SUBSCRIBERS = env.SUBSCRIBERS;
    if(env.RESEND_API_KEY) globalThis.RESEND_API_KEY = env.RESEND_API_KEY;
    if(env.TURNSTILE_SECRET) globalThis.TURNSTILE_SECRET = env.TURNSTILE_SECRET;
    if(env.TURNSTILE_HOSTNAMES) globalThis.TURNSTILE_HOSTNAMES = env.TURNSTILE_HOSTNAMES;
  }
  try{
  const u=new URL(req.url);const p=u.pathname;
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:CORS});
    if(p==='/api/contact' && req.method==='POST'){
      try{
        const ip=req.headers.get('CF-Connecting-IP')||'unknown';
        if(!(await rateLimit('contact:'+ip,5,300)))return j({error:'too many requests, try again later'},429,true);
        if(bodyTooLarge(req))return j({error:'request too large'},413,true);
        const body=await readJson(req); if(!body)return j({error:'invalid JSON body'},400,true);
        const token=(body['cf-turnstile-response']||'').trim();
        const allowedHosts=(globalThis.TURNSTILE_HOSTNAMES||'chainplus.tech').split(',').map(function(h){return h.trim();}).filter(Boolean);
        if(!(await siteverify(token,'contact',ip,globalThis.TURNSTILE_SECRET,allowedHosts)))return j({error:'bot verification failed'},403,true);
        const name=(body.name||'').trim().slice(0,100);
        const email=(body.email||'').trim().toLowerCase().slice(0,254);
        const subject=(body.subject||'').trim().slice(0,200);
        const message=(body.message||'').trim().slice(0,5000);
        if(!name||!email||!subject||!message)return j({error:'all fields required'},400,true);
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return j({error:'invalid email'},400,true);
        if(!globalThis.RESEND_API_KEY)return j({error:'email service not configured'},503,true);
        const res=await fetch('https://api.resend.com/emails',{
          method:'POST',
          headers:{'Authorization':'Bearer '+globalThis.RESEND_API_KEY,'Content-Type':'application/json'},
          body:JSON.stringify({
            from:'ChainPlus Contact <welcome@chainplus.tech>',
            to:['support@chainplus.tech'],
            reply_to:[email],
            subject:'[Contact] '+subject,
            html:'<p><strong>From:</strong> '+esc(name)+' ('+esc(email)+')</p><p><strong>Subject:</strong> '+esc(subject)+'</p><hr><p>'+esc(message).replace(/\n/g,'<br>')+'</p>',
            text:'From: '+name+' ('+email+')\nSubject: '+subject+'\n\n'+message
          })
        });
        if(!res.ok)return j({error:'failed to send message'},502,true);
        return j({ok:true,message:'message sent'},200,true);
      }catch(e){console.error('Contact handler error:', e && e.message);return j({error:'contact failed'},500,true);}
    }
    if(p==='/api/subscribe' && req.method==='POST'){
      try{
        const ip=req.headers.get('CF-Connecting-IP')||'unknown';
        if(!(await rateLimit('subscribe:'+ip,10,300)))return j({error:'too many requests, try again later'},429,true);
        if(bodyTooLarge(req))return j({error:'request too large'},413,true);
        const body=await readJson(req); if(!body)return j({error:'invalid JSON body'},400,true);
        const token=(body['cf-turnstile-response']||'').trim();
        const allowedHosts=(globalThis.TURNSTILE_HOSTNAMES||'chainplus.tech').split(',').map(function(h){return h.trim();}).filter(Boolean);
        if(!(await siteverify(token,'subscribe',ip,globalThis.TURNSTILE_SECRET,allowedHosts)))return j({error:'bot verification failed'},403,true);
        const email=(body.email||'').trim().toLowerCase().slice(0,254);
        if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return j({error:'invalid email format'},400,true);
        const domain=email.split('@')[1];
        if(isDisposable(domain))return j({error:'disposable email not allowed'},400,true);
        const mx=await hasMX(domain);
        if(!mx)return j({error:'email domain has no mail server'},400,true);
        if(globalThis.SUBSCRIBERS){
          const existing=await globalThis.SUBSCRIBERS.get(email);
          if(existing)return j({ok:true,message:'already subscribed'},200,true);
          await globalThis.SUBSCRIBERS.put(email, JSON.stringify({email:email,subscribedAt:new Date().toISOString()}));
        }
        if(globalThis.RESEND_API_KEY){
          try{
            const res = await fetch('https://api.resend.com/emails',{
              method:'POST',
              headers:{'Authorization':'Bearer '+globalThis.RESEND_API_KEY,'Content-Type':'application/json'},
              body:JSON.stringify({
                from:'ChainPlus <welcome@chainplus.tech>',
                reply_to:['support@chainplus.tech'],
                headers:{'List-Unsubscribe':'<mailto:support@chainplus.tech?subject=unsubscribe>, <https://chainpulse-api.miketembo828.workers.dev/api/unsubscribe?email='+encodeURIComponent(email)+'>','List-Unsubscribe-Post':'List-Unsubscribe=One-Click'},
                to:[email],
                subject:'Welcome to ChainPlus — we\'re glad you\'re here',
                html:'<div style="font-family:Inter,system-ui,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#1a1a1a"><h2 style="font-size:24px;margin:0 0 16px;color:#111">Welcome to ChainPlus</h2><p style="font-size:16px;line-height:1.6;margin:0 0 16px">Hey there 👋</p><p style="font-size:16px;line-height:1.6;margin:0 0 16px">Thank you for subscribing. It genuinely means a lot to us that you chose to follow along. We started ChainPlus because we believe crypto news should be clear, honest, and actually useful — not noise.</p><p style="font-size:16px;line-height:1.6;margin:0 0 16px">Here\'s what you can expect:</p><ul style="font-size:16px;line-height:1.6;margin:0 0 16px;padding-left:20px"><li>Top crypto headlines, curated daily</li><li>No clickbait, no spam — ever</li><li>One email, straight to the point</li></ul><p style="font-size:16px;line-height:1.6;margin:0 0 24px">If you ever have feedback, a question, or just want to say hi, reply to this email. We read every single one.</p><p style="font-size:16px;line-height:1.6;margin:0 0 8px">Grateful you\'re here,</p><p style="font-size:16px;line-height:1.6;margin:0;font-weight:600">The ChainPlus Team</p><hr style="border:none;border-top:1px solid #e5e5e5;margin:24px 0"><p style="font-size:12px;color:#888;margin:0">You\'re receiving this because you subscribed at chainplus.tech. No spam. To unsubscribe, reply with \"unsubscribe\" or email support@chainplus.tech.</p></div>',
                text:'Welcome to ChainPlus\n\nHey there,\n\nThank you for subscribing. It genuinely means a lot to us that you chose to follow along. We started ChainPlus because we believe crypto news should be clear, honest, and actually useful — not noise.\n\nHere\'s what you can expect:\n- Top crypto headlines, curated daily\n- No clickbait, no spam — ever\n- One email, straight to the point\n\nIf you ever have feedback, a question, or just want to say hi, reply to this email. We read every single one.\n\nGrateful you\'re here,\nThe ChainPlus Team\n\n---\nYou\'re receiving this because you subscribed at chainplus.tech. No spam. To unsubscribe, reply with \"unsubscribe\" or email support@chainplus.tech.'
              })
            });
            if(!res.ok){ console.error('Resend returned', res.status, await res.text().catch(()=>'' )); }
          }catch(e){ console.error('Resend welcome email failed:', e && e.message); }
        }
        return j({ok:true,message:'subscribed'},200,true);
      }catch(e){console.error('Subscribe handler error:', e && e.message);return j({error:'subscribe failed'},500,true);}
    }
    if(p==='/api/unsubscribe'){
      if(req.method==='GET'){
        const email=(u.searchParams.get('email')||'').trim().toLowerCase();
        let ok=false;
        if(email&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&globalThis.SUBSCRIBERS){
          try{const existing=await globalThis.SUBSCRIBERS.get(email);if(existing){await globalThis.SUBSCRIBERS.delete(email);}ok=true;}catch(e){}
        }
        const msg=ok?'You have been unsubscribed.':'That unsubscribe link is invalid or expired.';
        return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Unsubscribe · ChainPlus</title><body style="font-family:system-ui,sans-serif;max-width:560px;margin:80px auto;padding:0 20px;color:#111"><h1 style="font-size:24px">ChainPlus</h1><p>'+msg+'</p><p><a href="https://chainplus.tech/">Return to ChainPlus</a></p></body>',{status:200,headers:{'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'}});
      }
      if(req.method!=='POST')return j({error:'method not allowed'},405,true);
      try{
        if(bodyTooLarge(req))return j({error:'request too large'},413,true);
        const body=await readJson(req); if(!body)return j({error:'invalid JSON body'},400,true);
        const email=(body.email||'').trim().toLowerCase();
        if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return j({error:'invalid email'},400,true);
        if(globalThis.SUBSCRIBERS){
          const existing=await globalThis.SUBSCRIBERS.get(email);
          if(existing){await globalThis.SUBSCRIBERS.delete(email);}
        }
        return j({ok:true,message:'unsubscribed'},200,true);
      }catch(e){console.error('Unsubscribe handler error:', e && e.message);return j({error:'unsubscribe failed'},500,true);}
    }
    if(p==='/api/news'||p==='/api/news/'){
      const lim=clamp(u.searchParams.get('limit'),1,100,20);
      const pg=clamp(u.searchParams.get('page'),1,1000,1);
      const cat=u.searchParams.get('category');
      let a=await cacheGet('rss');
      if(!a){a=await rss();await cachePut('rss',a,60);}
      if(cat&&cat!=='all'){const q=cat.toLowerCase();a=a.filter(function(x){return (x.category||'').toLowerCase()===q;});}
      const s=(pg-1)*lim;const pgd=a.slice(s,s+lim);
      return j({articles:pgd,totalCount:a.length,page:pg,limit:lim,hasMore:s+lim<a.length,_source:'rss'},200,false,60);
    }
    if(p==='/api/trending'||p==='/api/trending/'){
      let a=await cacheGet('rss');
      if(!a){a=await rss();await cachePut('rss',a,60);}
      const t=trend(a);return j({trending:t},200,false,60);
    }
    if(p==='/api/categories'||p==='/api/categories/'||p==='/api/news/categories'||p==='/api/news/categories/'){
      return j({categories:['all','bitcoin','ethereum','defi','solana','nft','regulation','markets','general']});
    }
    if(p==='/api/sources'||p==='/api/sources/'){
      return j({sources:SOURCES.map(function(s){return {name:s.name,url:s.url,host:new URL(s.url).hostname.replace(/^www\./,'')};})},200,false,3600);
    }
    if(p==='/api/breaking'||p==='/api/breaking/'){
      const lim=clamp(u.searchParams.get('limit'),1,50,12);
      let a=await cacheGet('rss');
      if(!a){a=await rss();await cachePut('rss',a,60);}
      return j({articles:a.slice(0,lim),totalCount:a.length});
    }
    if(p==='/api/fear-greed'||p==='/api/fear-greed/'){
      try{const ctrl=new AbortController();const tid=setTimeout(function(){ctrl.abort();},5000);const r=await fetch('https://api.alternative.me/fng/?limit=1',{signal:ctrl.signal});clearTimeout(tid);if(r.ok){const d=await r.json();const v=d&&d.data&&d.data[0];if(v)return j({value:parseInt(v.value,10),classification:v.value_classification,timestamp:v.timestamp});}}catch(e){}
      return j({value:50,classification:'Neutral'});
    }
    if(p==='/api/search'||p==='/api/search/'){
      const q=(u.searchParams.get('q')||'').toLowerCase().trim();
      const lim=clamp(u.searchParams.get('limit'),1,50,20);
      if(!q)return j({articles:[],totalCount:0});
      let a=await cacheGet('rss');
      if(!a){a=await rss();await cachePut('rss',a,60);}
      const f=a.filter(function(x){return (x.title||'').toLowerCase().includes(q)||(x.description||'').toLowerCase().includes(q);}).slice(0,lim);
      return j({articles:f,totalCount:f.length},200,false,60);
    }
    return j({error:'not found'},404);
  }catch(e){console.error('Unhandled handler error:', e && e.message);return j({error:'internal error'},500);}
}
// ES module format (wrangler deploy)
export default { async fetch(request, env, ctx) { return handle(request, env); } };
