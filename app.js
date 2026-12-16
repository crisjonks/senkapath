import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,signOut} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFirestore,doc,collection,getDoc,getDocs,setDoc,addDoc,updateDoc} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {firebaseConfig,API_URL} from "./config.js";

if(!firebaseConfig.apiKey){document.getElementById("app").textContent="Add your Firebase web config to config.js first.";throw Error("Missing config")}
const fb=initializeApp(firebaseConfig),auth=getAuth(fb),db=getFirestore(fb);
const app=document.getElementById("app");
let user,me;
const $=s=>app.querySelector(s), on=(s,f)=>{const e=$(s);if(e)e.onclick=f};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const path=(...p)=>["users",user.uid,...p].join("/");
const list=async(...p)=>(await getDocs(collection(db,path(...p)))).docs.map(d=>({id:d.id,...d.data()}));
const day=(off=0)=>new Date(Date.now()+off*864e5).toLocaleDateString("en-CA");
const shuffle=a=>[...a].sort(()=>Math.random()-.5);
const norm=s=>String(s).trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ");

// Senka the fox: idle, happy, hint, streak
function senka(text,mood="idle"){
  const eyes={idle:'<path d="M22 33h.1M42 33h.1"/>',happy:'<path d="M18 34q4-6 8 0M38 34q4-6 8 0"/>',hint:'<path d="M22 33h.1M38 31h8"/>',streak:'<path d="M22 28v9M18 33h8M42 28v9M38 33h8"/>'}[mood];
  return `<div class="say ${mood==="happy"||mood==="streak"?"happy":""}"><svg width="64" height="64" viewBox="0 0 64 64" aria-label="Senka"><path fill="#f2772e" d="M6 4l18 14h16L58 4l-2 30-24 28L8 34z"/><path fill="#fff" d="M10 36l22 6 22-6-22 26z"/><g stroke="#17343a" stroke-width="4" stroke-linecap="round" fill="none">${eyes}<path d="M32 50h.1"/></g></svg><p>${esc(text)}</p></div>`;
}

async function ai(task,body){
  const res=await fetch(`${API_URL}/generate`,{method:"POST",headers:{
    "Content-Type":"application/json",Authorization:`Bearer ${await user.getIdToken()}`,
    "X-User-Key":localStorage.key_or||""},body:JSON.stringify({task,model:localStorage.model,...body})});
  const data=await res.json().catch(()=>({}));
  if(!res.ok) throw Error(data.error||"Generation failed. Try again.");
  return data;
}
async function busy(label,fn){
  const old=app.innerHTML; app.innerHTML=senka(label,"hint");
  try{await fn()}catch(e){app.innerHTML=old;alert(e.message);home()}
}

const authErrors={
  "auth/invalid-credential":"Wrong email or password.",
  "auth/email-already-in-use":"That email already has an account. Sign in, or use Google.",
  "auth/weak-password":"Use at least 6 characters for the password.",
  "auth/invalid-email":"Enter a valid email address.",
  "auth/operation-not-allowed":"Email sign-in isn’t turned on in Firebase yet.",
  "auth/too-many-requests":"Too many tries. Wait a bit and try again."
};
function signIn(){
  app.innerHTML='<h1>Study your own notes in short lessons.</h1>'+senka("I’m Senka. Add what you’re studying and I’ll turn it into practice.")+
  `<form id="auth"><input id="email" type="email" autocomplete="email" placeholder="Email" required><input id="pw" type="password" autocomplete="current-password" placeholder="Password" minlength="6" required><button class="go wide">Sign in</button></form>
  <button class="wide" id="up">Create account</button><button class="wide" id="in">Continue with Google</button><button class="link" id="reset">Forgot password?</button><p id="msg" role="status"></p>`;
  const say=t=>{const m=$("#msg");if(m)m.textContent=t};
  const run=async fn=>{say("");try{await fn()}catch(e){say(authErrors[e.code]||e.message)}};
  const email=()=>$("#email").value.trim(), pw=()=>$("#pw").value;
  $("#auth").onsubmit=e=>{e.preventDefault();run(()=>signInWithEmailAndPassword(auth,email(),pw()))};
  on("#up",()=>{if($("#auth").reportValidity())run(()=>createUserWithEmailAndPassword(auth,email(),pw()))});
  on("#in",()=>run(()=>signInWithPopup(auth,new GoogleAuthProvider())));
  on("#reset",()=>{if($("#email").reportValidity())run(async()=>{await sendPasswordResetEmail(auth,email());say("If that email has an account, a reset link is on its way.")})});
}

onAuthStateChanged(auth,async u=>{
  user=u;
  if(!u) return signIn();
  const snap=await getDoc(doc(db,path()));
  me=snap.data()||{xp:0,streak:0,lastDay:""};
  if(!snap.exists()) await setDoc(doc(db,path()),me);
  home();
});

async function reward(xp){
  me=(await getDoc(doc(db,path()))).data()||me;
  if(me.lastDay!==day()) me.streak=me.lastDay===day(-1)?me.streak+1:1;
  me.lastDay=day(); me.xp+=xp;
  await setDoc(doc(db,path()),me);
}

const top=()=>`<div class="top"><b>SenkaPath</b><div><span>${me.lastDay>=day(-1)?me.streak:0} day streak</span><span>${me.xp} XP</span></div></div>`;

async function home(){
  const decks=await list("decks");
  app.innerHTML=top()+"<h1>Your decks</h1>"+
  (decks.map(d=>{const p=Math.round(Object.values(d.mastery||{}).reduce((a,b)=>a+b,0)/(d.nodes||1));
    return `<button class="row" data-id="${d.id}">${esc(d.title)}<small>${d.nodes?p+"% mastered":"Not started"}</small><div class="bar"><i style="width:${p}%"></i></div></button>`}).join("")||senka("No decks yet. Name your first subject below."))+
  `<h3>New deck</h3><input id="title" maxlength="100" placeholder="Biology unit 3"><button class="go" id="new">Create deck</button>
  <details><summary>AI settings</summary><input id="model" placeholder="Model (blank uses openrouter/free)" value="${esc(localStorage.model||"")}"><input id="key" type="password" placeholder="Your OpenRouter key (optional, stays on this device)" value="${esc(localStorage.key_or||"")}"><button id="save">Save settings</button></details><button class="link" id="out">Sign out</button>`;
  app.querySelectorAll("[data-id]").forEach(b=>b.onclick=()=>openDeck(b.dataset.id));
  on("#new",async()=>{const title=$("#title").value.trim();if(title)openDeck((await addDoc(collection(db,path("decks")),{title,mastery:{}})).id)});
  on("#out",()=>{localStorage.removeItem("key_or");signOut(auth)});
  on("#save",()=>{localStorage.model=$("#model").value.trim();localStorage.key_or=$("#key").value.trim();alert("Settings saved")});
}

const script=src=>new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)});
async function readFile(f){
  const ext=f.name.split(".").pop().toLowerCase();
  if(["txt","md"].includes(ext)) return f.text();
  if(ext==="pdf"){
    const pdf=await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.min.mjs");
    pdf.GlobalWorkerOptions.workerSrc="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.worker.min.mjs";
    const d=await pdf.getDocument({data:await f.arrayBuffer()}).promise;let out="";
    for(let i=1;i<=d.numPages;i++) out+=(await(await d.getPage(i)).getTextContent()).items.map(x=>x.str).join(" ")+"\n";
    return out;
  }
  if(ext==="pptx"){
    await script("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js");
    const z=await JSZip.loadAsync(f), slides=Object.keys(z.files).filter(n=>/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>a.localeCompare(b,0,{numeric:true}));
    return (await Promise.all(slides.map(async n=>[...new DOMParser().parseFromString(await z.file(n).async("string"),"text/xml").getElementsByTagName("a:t")].map(t=>t.textContent).join(" ")))).join("\n");
  }
  throw Error("Use a PDF, PPTX, TXT or MD file.");
}

async function openDeck(id,start){
  const ref=doc(db,path("decks",id)), d=(await getDoc(ref)).data(), mats=await list("decks",id,"materials"), exams=await list("decks",id,"exams");
  const material=mats.map(m=>m.text).join("\n\n").slice(0,40000), g=d.guide;
  if(d.path)d.path=JSON.parse(d.path);
  const gen=(task,then)=>()=>material?busy("Senka is writing…",async()=>then(await ai(task,{material}))):alert("Add material first.");
  const exam=timed=>gen("exam",r=>runExam(id,r.questions,timed));
  const views={
    path:()=>d.path?`<div class="trail">${d.path.map((n,i)=>{const m=d.mastery[i]||0;return `<button data-n="${i}" ${i&&(d.mastery[i-1]||0)<60?"disabled":""}><b class="${m>=60?"done":""}">${i+1}</b><span>${esc(n.title)}<small>${m?m+"% best":n.questions.length+" questions"}</small></span></button>`}).join("")}</div><button class="link" id="mk">Rebuild path</button>`
      :`<p>Turn your notes into five short lessons.</p><button class="go wide" id="mk">Build learning path</button>`,
    notes:()=>(mats.map(m=>`<div class="note">${esc(m.name)}</div>`).join("")||"<p>Add your notes to get started.</p>")+`<h3>Upload a file</h3><input type="file" id="file" accept=".pdf,.pptx,.txt,.md"><h3>Or paste text</h3><textarea id="paste"></textarea><button class="go" id="add">Add material</button>`,
    guide:()=>(g?[["Key concepts",g.concepts],["Definitions",g.definitions],["Formulas and summaries",g.summaries],["Common pitfalls",g.pitfalls]].map(([h,a])=>`<h3>${h}</h3><ul>${(a||[]).map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`).join(""):"<p>Get your notes on one scannable page.</p>")+`<button class="${g?"":"go"}" id="gd">${g?"Refresh guide":"Make study guide"}</button>`,
    exams:()=>`<p>About 15 questions. Timed mode gives you a minute for each.</p><button class="go" id="timed">Start timed exam</button><button id="free">Start untimed exam</button>`+exams.sort((a,b)=>b.at-a.at).map(e=>`<div class="note">${new Date(e.at).toLocaleDateString()}: ${e.score}%</div>`).join("")
  };
  const show=tab=>{
    app.innerHTML=top()+`<button class="link" id="back">Back to decks</button><h1>${esc(d.title)}</h1><div class="tabs">${Object.keys(views).map(t=>`<button data-t="${t}" class="${t===tab?"on":""}">${t[0].toUpperCase()+t.slice(1)}</button>`).join("")}</div>${views[tab]()}`;
    on("#back",home);
    app.querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>show(b.dataset.t));
    app.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>lesson(id,d,+b.dataset.n));
    on("#add",()=>{const f=$("#file").files[0],typed=$("#paste").value;busy("Reading your material…",async()=>{
      const text=(f?await readFile(f):typed).trim().slice(0,200000);
      if(text.length<100) throw Error("Not enough readable text. Scanned PDFs have none, so paste the text instead.");
      await addDoc(collection(db,path("decks",id,"materials")),{name:f?.name||"Pasted notes",text});
      openDeck(id,"path");
    })});
    on("#mk",gen("path",async r=>{await updateDoc(ref,{path:JSON.stringify(r.nodes),nodes:r.nodes.length,mastery:{}});openDeck(id,"path")}));
    on("#gd",gen("guide",async r=>{await updateDoc(ref,{guide:r});openDeck(id,"guide")}));
    on("#timed",exam(true));on("#free",exam(false));
  };
  show(start||(material?"path":"notes"));
}

// Renders a question into box; returns a function that reads the answer
function question(q,box){
  box.innerHTML=`<h3>${esc(q.prompt)}</h3><div></div>`;
  const area=box.lastChild; let val="";
  if(q.type==="mc"||q.type==="tf"){
    area.className="options";
    (q.type==="tf"?["True","False"]:shuffle(q.options)).forEach(o=>{const b=document.createElement("button");b.textContent=o;
      b.onclick=()=>{val=o;[...area.children].forEach(c=>c.classList.toggle("on",c===b))};area.append(b)});
  }else if(q.type==="order"){
    val=[];const out=document.createElement("p");
    shuffle(q.answer).forEach(o=>{const b=document.createElement("button");b.textContent=o;b.onclick=()=>{val.push(o);b.disabled=true;out.textContent=val.join(" → ")};area.append(b)});
    const r=document.createElement("button");r.textContent="Reset order";r.onclick=()=>{val.length=0;out.textContent="";area.querySelectorAll("button").forEach(b=>b.disabled=false)};area.append(r,out);
  }else if(q.type==="match"){
    const rights=shuffle(q.pairs.map(p=>p[1]));
    area.innerHTML=q.pairs.map(p=>`<label>${esc(p[0])}<select><option value="">Choose</option>${rights.map(r=>`<option>${esc(r)}</option>`).join("")}</select></label>`).join("");
    return ()=>[...area.querySelectorAll("select")].map(s=>s.value);
  }else{area.innerHTML="<textarea></textarea>";return ()=>area.firstChild.value}
  return ()=>val;
}
const key=q=>q.type==="match"?q.pairs.map(p=>p[1]):q.answer;
const shown=a=>[].concat(a).join(", ");
// Short answers pass if they include most of the expected keywords
const right=(q,a)=>q.type==="short"?q.keywords.filter(k=>norm(a).includes(norm(k))).length>=Math.ceil(q.keywords.length*.6)
  :[].concat(a).map(norm).join("|")===[].concat(key(q)).map(norm).join("|");

function lesson(id,d,n){
  const qs=d.path[n].questions;let i=0,score=0;
  const next=async()=>{
    if(i===qs.length){
      const pct=Math.round(score/qs.length*100);
      d.mastery[n]=Math.max(pct,d.mastery[n]||0);
      await updateDoc(doc(db,path("decks",id)),{mastery:d.mastery});await reward(score*10);
      app.innerHTML=senka(`Lesson done: ${pct}%, +${score*10} XP. ${pct>=60?"Next node unlocked!":"Reach 60% to unlock the next one."}`,pct>=60?"happy":"hint")+'<button class="go" id="ok">Continue</button>';
      return on("#ok",()=>openDeck(id));
    }
    const q=qs[i];app.innerHTML=`<progress max="${qs.length}" value="${i}"></progress><div class="card"></div><div id="fb"></div><button class="go wide" id="chk">Check</button>`;
    const read=question(q,$(".card"));let done=false;
    on("#chk",()=>{
      if(done){i++;return next()}
      const a=read();if(!shown(a))return;
      done=true;const ok=right(q,a);score+=ok;
      $("#fb").className=ok?"good":"bad";$("#fb").innerHTML=senka(`${ok?"Yes!":"Not yet. Answer: "+shown(key(q))+"."} ${q.explain}`,ok?"happy":"hint");
      $("#chk").textContent="Continue";
    });
  };
  next();
}

function runExam(id,qs,timed){
  app.innerHTML=`<h2>Mock exam <span id="clock"></span></h2>${qs.map(()=>'<div class="card"></div>').join("")}<button class="go wide" id="end">Submit exam</button>`;
  const reads=[...app.querySelectorAll(".card")].map((c,i)=>question(qs[i],c));
  let left=qs.length*60,timer,done=false;
  const finish=async()=>{
    if(done)return;done=true;clearInterval(timer);
    const answers=reads.map(r=>shown(r())),oks=reads.map((r,i)=>right(qs[i],r())),topics={};
    qs.forEach((q,i)=>{const t=topics[q.topic]??=[0,0];t[0]+=oks[i];t[1]++});
    const score=Math.round(oks.filter(Boolean).length/qs.length*100);
    await addDoc(collection(db,path("decks",id,"exams")),{at:Date.now(),score,answers,questions:JSON.stringify(qs)});
    await reward(oks.filter(Boolean).length*10);
    app.innerHTML=senka(`You scored ${score}%.`,score>=70?"happy":"hint")+
      Object.entries(topics).map(([t,[c,n]])=>`<div class="note">${esc(t)}: ${c} of ${n}</div>`).join("")+
      qs.map((q,i)=>oks[i]?"":`<div class="card"><b>${esc(q.prompt)}</b><br>You: ${esc(answers[i]||"blank")}<br>Answer: ${esc(shown(key(q)))}<br>${esc(q.explain)}</div>`).join("")+'<button id="ok">Back to deck</button>';
    on("#ok",()=>openDeck(id));
  };
  on("#end",finish);
  if(timed)timer=setInterval(()=>{if(!$("#clock"))return clearInterval(timer);left--;$("#clock").textContent=`${left/60|0}:${String(left%60).padStart(2,"0")}`;if(left<=0)finish()},1000);
}
