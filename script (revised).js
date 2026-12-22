/* script.js: ALL the JavaScript of the SAPC COR Clearance System, in six parts */

/* ============ PART 1: data, saving, login memory and helpers ============ */

// ---------- Lists used by the dropdowns ----------
const PAYMENT=["Paid","Partial","Pending"], COR=["Cleared","Processing","Not cleared"],
  DEFICIENCY=["None","Incomplete requirements","Missing submission","Unsettled payment"],
  PERMIT=["Pending","Approved"], OPTIONS=["Annual","Semestral","Quarterly","Monthly"],
  STATUSES=["Paid","Partial","Pending","Cleared","Processing","Not cleared"];
const TERMS=[
  {key:"u1",name:"Unit Assessment 1",sub:"Clearance before Unit exam 1"},
  {key:"u2",name:"Unit Assessment 2",sub:"Clearance before Unit exam 2"},
  {key:"te",name:"Term Examination", sub:"Clearance before term exam"}];
const ASSESS=["1st","2nd","3rd","4th","5th","6th","7th","8th","9th"].map(x=>x+" Assessment");
const newTerms=()=>({u1:{pay:"Pending",cor:"Not cleared",def:"None"},u2:{pay:"Pending",cor:"Not cleared",def:"None"},te:{pay:"Pending",cor:"Not cleared",def:"None"}});
const newFees=()=>({tuition:0,misc:0,other:0,subsidy:0,discount:0,paid:0,option:"Annual",assessor:"Nelsie P. De Vera"});

// ---------- Starting data (used the first time, before anything is saved) ----------
const DEFAULT_DB={
  grades:[7,8,9,10].map(g=>({g,name:"Grade "+g,level:"JHS",secs:["Section A","Section B","Section C","Section D"]}))
    .concat([
      {g:11,name:"Grade 11",level:"JHS",secs:["Section A","Section B","Section C"]},
      {g:12,name:"Grade 12",level:"SHS",secs:["STEM A","STEM B","STEM C","HUMSS","TVL-HE","TVL-ICT"]}
    ]),
  students:[{last:"Domingo", name:"Nikolai Gasis Domingo", id:"4639", pw:"Domingo4639", level:"SHS", grade:12, section:"TVL-ICT", sy:"2026–2027, 1st Sem",
    note:"Term Examination: Please submit your Form 137 copy to the Registrar.",
    terms:{u1:{pay:"Paid",cor:"Cleared",def:"None"},u2:{pay:"Paid",cor:"Cleared",def:"None"},te:{pay:"Paid",cor:"Processing",def:"Incomplete requirements"}},
    fees:{tuition:9883,misc:2800,other:6817,subsidy:17500,discount:0,paid:2000,option:"Annual",assessor:"Nelsie P. De Vera"},
    permits:["Approved","Approved","Approved","Pending","Pending","Pending","Pending","Pending","Pending"]}]
};
const ADMINS=[{user:"admin",pw:"admin123"}];   // demo only

// ---------- Saving (the browser keeps the data between pages) ----------
const DB_KEY="sapc-db", SESSION_KEY="sapc-session";
function loadDB(){
  try{
    const d=JSON.parse(localStorage.getItem(DB_KEY));
    if(d&&d.students&&d.grades){
      if(!d.grades.some(g=>g.g===11)){
        d.grades.push({g:11,name:"Grade 11",level:"JHS",secs:["Section A","Section B","Section C"]});
        d.grades.sort((a,b)=>a.g-b.g);
        localStorage.setItem(DB_KEY,JSON.stringify(d));
      }
      return d;
    }
  }catch(e){}
  return JSON.parse(JSON.stringify(DEFAULT_DB));
}
const db=loadDB(), students=db.students, GRADES=db.grades;
function saveDB(){try{localStorage.setItem(DB_KEY,JSON.stringify(db))}catch(e){}}

// ---------- Who is logged in (forgotten when the tab is closed) ----------
function getSession(){try{return JSON.parse(sessionStorage.getItem(SESSION_KEY))||{}}catch(e){return {}}}
function setSession(o){try{sessionStorage.setItem(SESSION_KEY,JSON.stringify(o))}catch(e){}}
function clearSession(){try{sessionStorage.removeItem(SESSION_KEY)}catch(e){}}

// ---------- Small helpers ----------
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cls=v=>({Paid:"good",Cleared:"good",Approved:"good",Partial:"wait",Processing:"wait",Pending:"wait","Not cleared":"bad",None:"none"}[v]||"bad");
const tag=v=>`<span class="tag ${cls(v)}">${esc(v)}</span>`;
const uname=s=>s.last+s.id;                       // username = last name + ID
const gradeLabel=g=>(GRADES.find(x=>x.g===g)||{name:g}).name;
const lab=s=>s.level==="JHS"?"Section":"Strand";
const secOf=s=>s.section;
const strandOf=s=>s.level==="SHS"?s.section.replace(/\s+[A-Z]$/,""):null;
const peso=n=>"₱"+Number(n||0).toLocaleString("en-PH",{minimumFractionDigits:2,maximumFractionDigits:2});
const calc=f=>{const gross=f.tuition+f.misc+f.other,total=Math.max(0,gross-f.subsidy-f.discount);return{gross,total,bal:Math.max(0,total-f.paid)}};
const opts=(list,cur)=>list.map(o=>`<option${o===cur?" selected":""}>${o}</option>`).join("");
const overall=s=>{const t=TERMS.map(x=>s.terms[x.key]);return `${t.filter(x=>x.pay==="Paid"&&x.cor==="Cleared").length} of ${t.length} assessments cleared`};
const ICO={
  Paid:'<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
  Partial:'<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  Pending:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  Cleared:'<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
  Processing:'<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>',
  "Not cleared":'<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>'};
const icon=n=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>`;

// ---------- Table rows shared by the student page (read-only) and admin page (editable) ----------
function statusRows(s,edit){
  return TERMS.map(t=>{const r=s.terms[t.key];return `<tr><td class="term">${t.name}<small>${t.sub}</small></td>`+
    (edit?[["pay",PAYMENT],["cor",COR],["def",DEFICIENCY]].map(([f,l])=>`<td><select aria-label="${t.name} ${f}" data-f="${t.key}.${f}">${opts(l,r[f])}</select></td>`).join("")
         :`<td>${tag(r.pay)}</td><td>${tag(r.cor)}</td><td>${tag(r.def)}</td>`)+`</tr>`}).join("");
}
function feeRows(s,edit){
  const f=s.fees,c=calc(f);
  const num=k=>edit?`<input class="amt" type="number" min="0" step="0.01" data-fee="${k}" value="${f[k]}" aria-label="${k}">`:peso(f[k]);
  const row=(l,v,c2="")=>`<tr class="${c2}"><td>${l}</td><td class="amt">${v}</td></tr>`;
  return row("Tuition Fee",num("tuition"))+row("Miscellaneous Fee",num("misc"))+row("Other Fees",num("other"))+
    row("Gross Total",peso(c.gross),"strong")+row("Subsidy Applied",num("subsidy"))+row("Discount Applied",num("discount"))+
    row("Total Amount Payable",peso(c.total),"strong")+
    row("Payment Option",edit?`<select data-fee="option" aria-label="Payment option">${opts(OPTIONS,f.option)}</select>`:esc(f.option))+
    row("Payment upon Enrollment",num("paid"))+row("Balance",peso(c.bal),"strong")+
    row(f.option==="Annual"?"Annual Due":f.option+" Due",c.bal?peso(c.bal):"-");
}
function permitRows(s,edit){
  return ASSESS.map((a,i)=>`<tr><td class="term">${a}</td><td>${edit?`<select aria-label="${a} permit" data-pm="${i}">${opts(PERMIT,s.permits[i])}</select>`:tag(s.permits[i])}</td></tr>`).join("");
}

/* ============ PART 2: switching between pages ============ */
const PAGES=["role","level","studentLogin","adminLogin","student","admin"];
let loginLevel="SHS";                       // set when the student picks Junior or Senior High
function show(name){
  PAGES.forEach(p=>{$("page-"+p).hidden=(p!==name)});
  window.scrollTo(0,0);
  if(name==="studentLogin")openStudentLogin();
  if(name==="adminLogin")openAdminLogin();
  if(name==="student")openStudent();
  if(name==="admin")openAdmin();
}
// Any button with data-go="pageName" moves to that page. data-level remembers JHS or SHS.
document.addEventListener("click",e=>{
  const g=e.target.closest("[data-go]");
  if(!g)return;
  if(g.dataset.level)loginLevel=g.dataset.level;
  if(g.dataset.go==="role")clearSession();     // going back to the first page signs you out
  show(g.dataset.go);
});

/* ============ PART 3: LOGIN PAGES ============ */
function openStudentLogin(){
  const text=loginLevel==="JHS"?"Junior High":"Senior High";
  $("slLevel").textContent=text+" School";
  $("slDemo").textContent=loginLevel==="JHS"?"Demo: add a Junior High student from the admin page first.":"Demo: Domingo4639 / Domingo4639";
  $("slForm").reset();$("slMsg").textContent="";
}
$("slForm").addEventListener("submit",e=>{
  e.preventDefault();
  const user=$("slUser").value.trim(), pass=$("slPass").value;
  const s=students.find(x=>uname(x).toLowerCase()===user.toLowerCase()&&x.pw===pass);
  if(!s){$("slMsg").textContent="Incorrect username or password.";return;}
  if(s.level!==loginLevel){$("slMsg").textContent="This is not a "+(loginLevel==="JHS"?"Junior High":"Senior High")+" student account.";return;}
  setSession({role:"student",level:loginLevel,user:uname(s)});
  show("student");
});
function openAdminLogin(){$("alForm").reset();$("alMsg").textContent="";}
$("alForm").addEventListener("submit",e=>{
  e.preventDefault();
  const user=$("alUser").value.trim(), pass=$("alPass").value;
  if(!ADMINS.some(a=>a.user===user&&a.pw===pass)){$("alMsg").textContent="Incorrect username or password.";return;}
  setSession({role:"admin"});
  show("admin");
});

/* ============ PART 4: STUDENT PAGE ============ */
let me=null;                                  // the student who is logged in
function openStudent(){
  me=students.find(x=>uname(x)===getSession().user);
  if(!me){clearSession();return show("role");}
  $("stName").textContent=me.name;
  $("stSummary").textContent=overall(me)+". Check your admin’s note for anything you still need to complete.";
  $("stStatusBody").innerHTML=statusRows(me,false);
  $("stNote").innerHTML=me.note?esc(me.note).replace(/\n/g,"<br>"):'<span class="muted">No note.</span>';
  $("stFeesBody").innerHTML=feeRows(me,false);
  $("stAssessor").textContent=me.fees.assessor;
  $("stPermitBody").innerHTML=permitRows(me,false);
  $("stFacts").innerHTML=[
    ["Name",me.name],["Student ID",me.id],["Username",uname(me)],
    ["Level",me.level==="JHS"?"Junior High School":"Senior High School"],
    ["Grade",gradeLabel(me.grade)],[lab(me),me.section],["School year",me.sy]
  ].map(([a,b])=>`<div><span>${a}</span><span>${esc(b)}</span></div>`).join("");
  $("stMenuCard").hidden=true;$("stMenuBtn").setAttribute("aria-expanded","false");$("stPwMsg").textContent="";
}
// Menu button shows or hides the profile card
$("stMenuBtn").addEventListener("click",()=>{
  const open=$("stMenuCard").hidden;
  $("stMenuCard").hidden=!open;
  $("stMenuBtn").setAttribute("aria-expanded",open);
  $("stPwMsg").textContent="";
});
// Change password
$("stPwForm").addEventListener("submit",e=>{
  e.preventDefault();
  const cp=$("stCp").value, np=$("stNp").value, n2=$("stNp2").value;
  let msg, ok=false;
  if(cp!==me.pw) msg="Current password is incorrect.";
  else if(np.length<6) msg="New password must be at least 6 characters.";
  else if(np!==n2) msg="New passwords do not match.";
  else if(np===cp) msg="New password must be different from the current one.";
  else{ me.pw=np; saveDB(); msg="Password updated."; ok=true; $("stPwForm").reset(); }
  $("stPwMsg").textContent=msg;
  $("stPwMsg").className="msg"+(ok?" ok":"");
});

/* ============ PART 5: ADMIN PAGE (filters, list, editing, adding, renaming) ============ */
// What the admin is currently looking at
const view={sel:0,status:null,grade:null,sec:null,q:"",group:"section"};
const say=(el,msg,bad)=>{el.textContent=msg;el.className="toast"+(bad?" bad":"")};
const hasStatus=(x,st)=>Object.values(x.terms).some(t=>t.pay===st||t.cor===st);

// ---------- Which students match the search and filters ----------
function filtered(ignoreStatus){
  const q=view.q.trim().toLowerCase();
  return students.map((x,i)=>({x,i})).filter(({x})=>
    (!q||x.name.toLowerCase().includes(q)||x.id.includes(q)||uname(x).toLowerCase().includes(q))&&
    (ignoreStatus||!view.status||hasStatus(x,view.status))&&
    (!view.grade||x.grade===view.grade)&&(!view.sec||x.section===view.sec));
}

// ---------- Top filter icons ----------
function renderChips(){
  const base=filtered(true);
  $("statusChips").innerHTML=STATUSES.map(st=>`<button class="chip ${cls(st)}" data-status="${st}" aria-pressed="${view.status===st}" title="Show students with ${st}">${icon(st)}${st} <span class="n">${base.filter(o=>hasStatus(o.x,st)).length}</span></button>`).join("");
  $("gradeChips").innerHTML=`<button class="chip" data-grade="" aria-pressed="${!view.grade}">All grades</button>`+
    GRADES.map(g=>`<button class="chip" data-grade="${g.g}" aria-pressed="${view.grade===g.g}">${esc(g.name)}</button>`).join("");
  const g=GRADES.find(x=>x.g===view.grade);
  $("secRow").hidden=!g;
  if(g){
    $("secLabel").textContent=lab({level:g.level});
    $("secChips").innerHTML=`<button class="chip" data-sec="" aria-pressed="${!view.sec}">All</button>`+
      g.secs.map(c=>`<button class="chip" data-sec="${esc(c)}" aria-pressed="${view.sec===c}">${esc(c)}</button>`).join("");
  }
}

// ---------- Student list (grouped) ----------
function groupKey(x){return view.group==="grade"?gradeLabel(x.grade):view.group==="strand"?strandOf(x):gradeLabel(x.grade)+" · "+secOf(x)}
function renderList(){
  const items=filtered(false);
  if(!items.length){$("stuList").innerHTML='<p class="muted">No students found.</p>';return;}
  // Groups follow the order of the grade levels, then the order the sections were listed in (not A-Z).
  const gi=x=>GRADES.findIndex(y=>y.g===x.grade), si=x=>GRADES[gi(x)].secs.indexOf(x.section), groups={};
  items.forEach(o=>{
    const k=groupKey(o.x)||"__na", grp=groups[k]=groups[k]||{i:gi(o.x),j:si(o.x),a:[]};
    grp.j=Math.min(grp.j,si(o.x));grp.a.push(o);
  });
  const keys=Object.keys(groups).filter(k=>k!=="__na").sort((a,b)=>groups[a].i-groups[b].i||groups[a].j-groups[b].j||a.localeCompare(b));
  if(groups.__na)keys.push("__na");
  $("stuList").innerHTML=keys.map(k=>`<p class="grp">${esc(k==="__na"?"Not applicable (Junior High)":k)} <span>(${groups[k].a.length})</span></p>`+
    groups[k].a.sort((a,b)=>a.x.last.localeCompare(b.x.last)||a.x.name.localeCompare(b.x.name))   /* students: A-Z by last name */.map(o=>`<button data-pick="${o.i}" aria-pressed="${o.i===view.sel}">${esc(o.x.name)}<br><span class="muted">${esc(o.x.id)} · ${esc(gradeLabel(o.x.grade))} ${esc(secOf(o.x))}</span></button>`).join("")).join("");
}

// ---------- Editor for the selected student ----------
const gradeOptions=(cur,withLevel)=>GRADES.map(x=>`<option value="${x.g}"${x.g===cur?" selected":""}>${esc(x.name)}${withLevel?" ("+(x.level==="JHS"?"Junior High":"Senior High")+")":""}</option>`).join("");
const secOptions=(g,cur)=>g.secs.map(c=>`<option${c===cur?" selected":""}>${esc(c)}</option>`).join("");
function renderEditor(){
  const s=students[view.sel];
  $("editor").hidden=!s; $("emptyMsg").hidden=!!s;
  if(!s)return;
  $("edName").textContent=s.name;
  $("pfName").value=s.name; $("pfLast").value=s.last; $("pfId").value=s.id; $("pfSy").value=s.sy;
  $("pfGrade").innerHTML=gradeOptions(s.grade,false);
  $("pfSec").innerHTML=secOptions(GRADES.find(x=>x.g===s.grade),s.section);
  $("pfSecLabel").textContent=lab(s);
  $("pfUser").textContent=uname(s);
  $("adStatusBody").innerHTML=statusRows(s,true);
  $("adNote").value=s.note;
  $("adFeesBody").innerHTML=feeRows(s,true);
  $("adAssessor").value=s.fees.assessor;
  $("adPermitBody").innerHTML=permitRows(s,true);
}
function renderAll(){renderChips();renderList();renderEditor()}

// ---------- Clicks: filters, picking a student ----------
document.addEventListener("click",e=>{
  const c=sel=>e.target.closest(sel);
  const st=c("[data-status]"),gr=c("[data-grade]"),sc=c("[data-sec]"),p=c("[data-pick]");
  if(st){view.status=view.status===st.dataset.status?null:st.dataset.status;renderAll();}
  else if(gr){view.grade=gr.dataset.grade?Number(gr.dataset.grade):null;view.sec=null;renderAll();}
  else if(sc){view.sec=sc.dataset.sec||null;renderAll();}
  else if(p){view.sel=+p.dataset.pick;say($("toast"),"");renderAll();}
});
$("q").addEventListener("input",e=>{view.q=e.target.value;renderChips();renderList();});
$("grp").addEventListener("change",e=>{view.group=e.target.value;renderList();});
$("saveBtn").addEventListener("click",()=>{saveDB();say($("toast"),"Changes saved.");});

// ---------- Editing the selected student (every change is saved right away) ----------
$("editor").addEventListener("change",e=>{
  const t=e.target,d=t.dataset,s=students[view.sel];
  if(!s)return;
  if(t.id==="adNote"){s.note=t.value;saveDB();return;}
  if(d.pm){s.permits[+d.pm]=t.value;saveDB();return;}
  if(d.f){const[k,fl]=d.f.split(".");s.terms[k][fl]=t.value;saveDB();say($("toast"),"");return renderAll();}
  if(d.fee){const k=d.fee;s.fees[k]=(k==="option"||k==="assessor")?t.value:(parseFloat(t.value)||0);saveDB();return renderEditor();}
  if(d.pf){
    const pf=d.pf,v=t.value.trim();
    if(pf==="id"&&!/^\d{4}$/.test(v)){say($("toast"),"Student ID must be 4 digits.",true);return renderEditor();}
    if(pf==="id"||pf==="last"){
      const next=(pf==="last"?v:s.last)+(pf==="id"?v:s.id);
      if(!v||students.some((x,j)=>j!==view.sel&&uname(x).toLowerCase()===next.toLowerCase())){say($("toast"),"That username is empty or already used.",true);return renderEditor();}
    }
    if(pf==="grade"){const g=GRADES.find(x=>x.g===Number(v));s.grade=g.g;s.level=g.level;s.section=g.secs[0];}
    else s[pf]=v;
    saveDB();say($("toast"),"");renderAll();
  }
});

// ---------- Add a student (the + button) ----------
function refreshAddForm(){
  const g=GRADES.find(x=>x.g===Number($("afGrade").value))||GRADES[0];
  $("afSec").innerHTML=secOptions(g,"");
  $("afSecLabel").textContent=lab({level:g.level});
  $("afHint").textContent=($("afLast").value.trim()||"Lastname")+($("afId").value.trim()||"0000");
}
$("addBtn").addEventListener("click",()=>{
  $("addCard").hidden=!$("addCard").hidden;
  if(!$("addCard").hidden){$("afGrade").innerHTML=gradeOptions(GRADES[0].g,true);$("afMsg").textContent="";refreshAddForm();}
});
$("afCancel").addEventListener("click",()=>{$("addCard").hidden=true});
$("afGrade").addEventListener("change",refreshAddForm);
["afLast","afId"].forEach(id=>$(id).addEventListener("input",refreshAddForm));
$("addForm").addEventListener("submit",e=>{
  e.preventDefault();
  const first=$("afFirst").value.trim(),last=$("afLast").value.trim(),id=$("afId").value.trim(),msg=m=>{$("afMsg").textContent=m};
  if(!first||!last)return msg("Enter the first and last name.");
  if(!/^\d{4}$/.test(id))return msg("Student ID must be 4 digits.");
  if(students.some(x=>uname(x).toLowerCase()===(last+id).toLowerCase()))return msg("That username already exists.");
  const g=GRADES.find(x=>x.g===Number($("afGrade").value));
  students.push({last,name:first+" "+last,id,pw:last+id,level:g.level,grade:g.g,section:$("afSec").value,sy:"2026–2027, 1st Sem",note:"",
    terms:newTerms(),fees:newFees(),permits:ASSESS.map(()=>"Pending")});
  saveDB();
  Object.assign(view,{sel:students.length-1,status:null,grade:null,sec:null,q:""});
  $("q").value="";$("addForm").reset();$("addCard").hidden=true;
  say($("toast"),"Student added.");renderAll();
});

// ---------- Rename grade levels and sections ----------
function renderManage(){
  $("manageBody").innerHTML=GRADES.map(g=>`<div style="margin-top:14px"><label>${g.level==="JHS"?"Junior High":"Senior High"} grade level name
    <input data-gn="${g.g}" value="${esc(g.name)}"></label>
    <div class="fgrid" style="margin-top:6px">${g.secs.map(c=>`<label>${g.level==="JHS"?"Section":"Strand / section"}<input data-sn="${g.g}" data-old="${esc(c)}" value="${esc(c)}"></label>`).join("")}</div></div>`).join("");
}
$("adManageBtn").addEventListener("click",()=>{$("manageCard").hidden=!$("manageCard").hidden;if(!$("manageCard").hidden){say($("manageToast"),"");renderManage();}});
$("closeManage").addEventListener("click",()=>{$("manageCard").hidden=true});
$("manageBody").addEventListener("change",e=>{
  const t=e.target,d=t.dataset,v=t.value.trim(),out=$("manageToast");
  if(d.gn){
    const g=GRADES.find(x=>x.g===Number(d.gn));
    if(!v||GRADES.some(x=>x!==g&&x.name.toLowerCase()===v.toLowerCase())){say(out,"Grade level name is empty or already used.",true);return renderManage();}
    g.name=v;say(out,"Grade level renamed.");
  }else if(d.sn){
    const g=GRADES.find(x=>x.g===Number(d.sn)),old=d.old;
    if(!v||g.secs.some(x=>x!==old&&x.toLowerCase()===v.toLowerCase())){say(out,"Section name is empty or already used.",true);return renderManage();}
    g.secs[g.secs.indexOf(old)]=v;
    students.forEach(x=>{if(x.grade===g.g&&x.section===old)x.section=v});
    if(view.sec===old)view.sec=v;
    say(out,"Section renamed.");
  }else return;
  saveDB();renderManage();renderAll();
});


/* ============ PART 6: START-UP (restore the page after a refresh) ============ */
function openAdmin(){say($("toast"),"");renderAll();}
const saved=getSession();
show(saved.role==="student"?"student":saved.role==="admin"?"admin":"role");
