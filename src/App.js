import React, { useState, useMemo } from "react";
import {
  ComposedChart, Bar, Line, XAxis, YAxis, Tooltip,
  ResponsiveContainer, ReferenceLine, Cell, CartesianGrid
} from "recharts";

/* ─── Tokens ─────────────────────────────────────────────── */
const T = {
  bg:"#f1f5f9", card:"#fff", border:"#e2e8f0", divider:"#f1f5f9",
  text:"#0f172a", sub:"#475569", muted:"#94a3b8",
  accent:"#4f6ef7", accentBg:"#eef0fe",
  green:"#16a34a", greenBg:"#dcfce7",
  red:"#dc2626",   redBg:"#fee2e2",
  amber:"#d97706", amberBg:"#fef3c7",
  sky:"#0ea5e9",   skyBg:"#e0f2fe",
  netColor: v => v > 0 ? "#16a34a" : v < 0 ? "#dc2626" : "#94a3b8",
  netBg:    v => v > 0 ? "#dcfce7" : v < 0 ? "#fee2e2" : "#f1f5f9",
};

/* Pack palette — two strong, distinct colours */
const PACK = {
  1: { name:"Pack A", color:"#be123c", bg:"#fff1f2", emoji:"🔴" },
  2: { name:"Pack B", color:"#1d4ed8", bg:"#eff6ff", emoji:"🔵" },
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap');
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:${T.bg};color:${T.text};font-family:'Figtree',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
  button,input{font-family:'Figtree',sans-serif;outline:none}
  ::-webkit-scrollbar{width:4px;height:4px}
  ::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:4px}
  .n{font-family:'JetBrains Mono',monospace;font-variant-numeric:tabular-nums}
  .tr:hover td{background:${T.bg}!important}
  @keyframes pulse-red{0%,100%{box-shadow:0 0 0 0 rgba(220,38,38,.4)}50%{box-shadow:0 0 0 4px rgba(220,38,38,.1)}}
  .foul-danger{animation:pulse-red 1.8s infinite}
`;

/* ─── Constants ──────────────────────────────────────────── */
const ROSTER = [
  {id:1, name:"Smash Gordon",      num:"007",roles:["J","P","B"]},
  {id:2, name:"Brutal Bette",      num:"19", roles:["P","B"]},
  {id:3, name:"Hit To Quit",       num:"42", roles:["J","B"]},
  {id:4, name:"Wrecks Appeal",     num:"00", roles:["J","P","B"]},
  {id:5, name:"Elbow Grease",      num:"13", roles:["B"]},
  {id:6, name:"Mary Terrorpin",    num:"08", roles:["B"]},
  {id:7, name:"Bam Bam Bettany",   num:"47", roles:["P","B"]},
  {id:8, name:"Lady Painsworth",   num:"22", roles:["J","B"]},
  {id:9, name:"Grimoire",          num:"66", roles:["B"]},
  {id:10,name:"Skate-astrophe",    num:"11", roles:["J","P","B"]},
  {id:11,name:"Agony Aunt",        num:"33", roles:["B"]},
  {id:12,name:"Brawling Betty",    num:"55", roles:["P","B"]},
  {id:13,name:"Knockout Nicky",    num:"73", roles:["J","B"]},
  {id:14,name:"Catastrophe",       num:"27", roles:["B"]},
  {id:15,name:"Slay Belle",        num:"88", roles:["J","P","B"]},
  {id:16,name:"Penny Dreadful",    num:"03", roles:["B"]},
  {id:17,name:"Scarlett O'Horror", num:"69", roles:["J","B"]},
  {id:18,name:"Block Widow",       num:"36", roles:["P","B"]},
  {id:19,name:"Blunt Force",       num:"14", roles:["B"]},
  {id:20,name:"The Punisher",      num:"99", roles:["J","P","B"]},
];
const PEN_TYPES = ["Low Block","High Block","Back Block","Block OOB","Direction",
  "Fail to Maint. Pack","Forearms","Multiplayer","Out of Bounds","Out of Play",
  "Cutting","Illegal Procedure","Insubordination","Head Contact"];
const SLOTS    = ["J","P","B0","B1","B2"];
const SL_LABEL = {J:"Jammer",P:"Pivot",B0:"Blocker",B1:"Blocker",B2:"Blocker"};
const SL_COLOR = {J:T.accent,P:T.amber,B0:T.sky,B1:T.sky,B2:T.sky};
const MAX_TO=3, MAX_OR=1;

/* ─── Helpers ────────────────────────────────────────────── */
const EMPTY  = () => ({J:null,P:null,B:[null,null,null]});
const luIds  = lu => [lu.J,lu.P,...lu.B].filter(Boolean);
const getS   = (lu,s) => s==="J"?lu.J:s==="P"?lu.P:lu.B[+s[1]];
function setS(lu,s,v){if(s==="J")return{...lu,J:v};if(s==="P")return{...lu,P:v};const b=[...lu.B];b[+s[1]]=v;return{...lu,B:b}}
function clrId(lu,id){return{J:lu.J===id?null:lu.J,P:lu.P===id?null:lu.P,B:lu.B.map(x=>x===id?null:x)}}
const packKey = lu => [lu.P,...lu.B].filter(Boolean).sort().join("-");
const f1 = v  => (v>=0?"+":"")+v.toFixed(1);
const fmtPct = v => Math.round(v)+"%";

/* ─── Analytics ──────────────────────────────────────────── */
function computeStats(hist,byId,gameRosterIds){
  const withPts=hist.filter(j=>j.ourPts!=null), total=hist.length;
  let cumUs=0,cumThem=0;
  const chartData=hist.map(jh=>{cumUs+=jh.ourPts||0;cumThem+=jh.theirPts||0;
    return{label:`${jh.period}.${String(jh.jam).padStart(2,"0")}`,us:jh.ourPts||0,them:jh.theirPts||0,cumUs,cumThem,diff:cumUs-cumThem};});
  const utilMap={};
  hist.forEach(jh=>luIds(jh.lu).forEach(id=>{utilMap[id]=(utilMap[id]||0)+1;}));
  const utilization=gameRosterIds.map(id=>({id,jams:utilMap[id]||0,pct:total?Math.round((utilMap[id]||0)/total*100):0})).sort((a,b)=>b.jams-a.jams);
  const packMap={};
  withPts.forEach(jh=>{const k=packKey(jh.lu);if(!k)return;const e=packMap[k]||(packMap[k]={key:k,members:[jh.lu.P,...jh.lu.B].filter(Boolean),jams:0,ourPts:0,theirPts:0});e.jams++;e.ourPts+=jh.ourPts||0;e.theirPts+=jh.theirPts||0;});
  const packs=Object.values(packMap).map(p=>({...p,netPJ:(p.ourPts-p.theirPts)/p.jams,label:p.members.map(id=>byId[id]?.num||"?").join("·")})).sort((a,b)=>b.netPJ-a.netPJ);
  const pairMap={};
  withPts.forEach(jh=>{const pp=[jh.lu.P,...jh.lu.B].filter(Boolean);for(let i=0;i<pp.length;i++)for(let j=i+1;j<pp.length;j++){const k=[pp[i],pp[j]].sort().join("-");const e=pairMap[k]||(pairMap[k]={ids:[pp[i],pp[j]],jams:0,ourPts:0,theirPts:0});e.jams++;e.ourPts+=jh.ourPts||0;e.theirPts+=jh.theirPts||0;}});
  const pairs=Object.values(pairMap).map(p=>({...p,netPJ:(p.ourPts-p.theirPts)/p.jams,label:p.ids.map(id=>byId[id]?.num||"?").join("+")})).sort((a,b)=>b.netPJ-a.netPJ);
  const jamMap={};
  hist.forEach(jh=>{if(!jh.lu.J)return;const e=jamMap[jh.lu.J]||(jamMap[jh.lu.J]={jams:0,ourPts:0,theirPts:0,lead:0,pj:0});if(jh.ourPts!=null){e.ourPts+=jh.ourPts||0;e.theirPts+=jh.theirPts||0;}e.jams++;if(jh.lead==="us")e.lead++;if(jh.powerJam?.home)e.pj++;});
  const jammers=Object.entries(jamMap).map(([id,s])=>({id:+id,...s,netPJ:s.jams?(s.ourPts-s.theirPts)/s.jams:0,leadPct:s.jams?Math.round(s.lead/s.jams*100):0})).sort((a,b)=>b.netPJ-a.netPJ);
  const jpMap={};
  withPts.forEach(jh=>{if(!jh.lu.J||!jh.lu.P)return;const k=`${jh.lu.J}::${jh.lu.P}`;const e=jpMap[k]||(jpMap[k]={jId:jh.lu.J,pId:jh.lu.P,jams:0,ourPts:0,theirPts:0});e.jams++;e.ourPts+=jh.ourPts||0;e.theirPts+=jh.theirPts||0;});
  const jammerPivot=Object.values(jpMap).map(e=>({...e,netPJ:(e.ourPts-e.theirPts)/e.jams})).sort((a,b)=>b.netPJ-a.netPJ);
  const jpkMap={};
  withPts.forEach(jh=>{if(!jh.lu.J)return;const pk=packKey(jh.lu);if(!pk)return;const k=`${jh.lu.J}::${pk}`;const e=jpkMap[k]||(jpkMap[k]={jId:jh.lu.J,pk,members:[jh.lu.P,...jh.lu.B].filter(Boolean),jams:0,ourPts:0,theirPts:0});e.jams++;e.ourPts+=jh.ourPts||0;e.theirPts+=jh.theirPts||0;});
  const jammerPack=Object.values(jpkMap).map(e=>({...e,netPJ:(e.ourPts-e.theirPts)/e.jams})).sort((a,b)=>b.netPJ-a.netPJ);
  const jvjMap={};
  withPts.forEach(jh=>{if(!jh.lu.J||!jh.oppJammer)return;const k=`${jh.lu.J}::${jh.oppJammer}`;const e=jvjMap[k]||(jvjMap[k]={ourJ:jh.lu.J,theirJ:jh.oppJammer,jams:0,ourPts:0,theirPts:0});e.jams++;e.ourPts+=jh.ourPts||0;e.theirPts+=jh.theirPts||0;});
  const jvj=Object.values(jvjMap).map(e=>({...e,netPJ:(e.ourPts-e.theirPts)/e.jams}));
  const vsWall={},vsOppJ={};
  withPts.forEach(jh=>{if(!jh.lu.J)return;if(jh.oppBlockers?.length){const wall=[...jh.oppBlockers].sort().join(",");const e=vsWall[jh.lu.J]||(vsWall[jh.lu.J]={});const f=e[wall]||(e[wall]={wall,jams:0,ourPts:0,theirPts:0});f.jams++;f.ourPts+=jh.ourPts||0;f.theirPts+=jh.theirPts||0;}
    if(jh.oppJammer){const pk=packKey(jh.lu);if(!pk)return;const e=vsOppJ[pk]||(vsOppJ[pk]={});const f=e[jh.oppJammer]||(e[jh.oppJammer]={jams:0,ourPts:0,theirPts:0});f.jams++;f.ourPts+=jh.ourPts||0;f.theirPts+=jh.theirPts||0;}});
  // Insights
  const tried=new Set(jammerPack.map(e=>`${e.jId}::${e.pk}`));
  const bestJP=jammerPack.filter(e=>e.jams>=2)[0];
  const worstJP=[...jammerPack].reverse().filter(e=>e.jams>=2)[0];
  const bestPack=packs.filter(e=>e.jams>=2)[0];
  const insights=[];
  if(bestJP){const sk=byId[bestJP.jId];insights.push({type:"green",title:"🔥 Hot combo",body:`#${sk?.num} ${sk?.name} with [${bestJP.members.map(id=>byId[id]?.num||"?").join(", ")}] — ${f1(bestJP.netPJ)} pts/jam over ${bestJP.jams} jams`});}
  if(worstJP&&worstJP.netPJ<-1){const sk=byId[worstJP.jId];insights.push({type:"red",title:"⚠️ Not working",body:`#${sk?.num} ${sk?.name} with this pack: ${f1(worstJP.netPJ)} pts/jam — consider a change`});}
  if(bestPack){jammers.forEach(j=>{if(!tried.has(`${j.id}::${bestPack.key}`)&&j.jams>0){const sk=byId[j.id];insights.push({type:"blue",title:"💡 Try this",body:`#${sk?.num} ${sk?.name} hasn't jammed with your best pack [${bestPack.label}] yet`})}});}
  return{packs,pairs,jammers,jammerPivot,jammerPack,jvj,vsWall,vsOppJ,utilization,chartData,insights,total};
}

/* ─── UI atoms ───────────────────────────────────────────── */
const Card=({children,style={}})=><div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:12,padding:18,...style}}>{children}</div>;
const Tag=({children,color=T.accent,bg=T.accentBg})=><span style={{background:bg,color,padding:"2px 8px",borderRadius:99,fontSize:11,fontWeight:700}}>{children}</span>;
const NetPill=({val})=><span className="n" style={{background:T.netBg(val),color:T.netColor(val),padding:"2px 9px",borderRadius:99,fontSize:12,fontWeight:700}}>{f1(val)}</span>;
const SecHead=({label,sub})=><div style={{marginBottom:14}}><div style={{fontWeight:700,fontSize:14,color:T.text}}>{label}</div>{sub&&<div style={{fontSize:12,color:T.muted,marginTop:2}}>{sub}</div>}</div>;
const Chips=({ids,byId})=><span style={{display:"inline-flex",gap:3,flexWrap:"wrap"}}>{ids.map(id=>byId[id]?<span key={id} style={{background:T.accentBg,color:T.accent,padding:"1px 7px",borderRadius:99,fontSize:11,fontWeight:700}}>#{byId[id].num}</span>:null)}</span>;
function NetBar({val,max=8}){const w=`${Math.min(Math.abs(val),max)/max*44}px`;return<span style={{display:"inline-flex",alignItems:"center",gap:3}}>{val<0&&<span style={{width:w,height:5,background:T.red,borderRadius:3,opacity:.7}}/>}<span className="n" style={{fontSize:12,color:T.netColor(val),fontWeight:600,minWidth:34,textAlign:"center"}}>{f1(val)}</span>{val>0&&<span style={{width:w,height:5,background:T.green,borderRadius:3,opacity:.7}}/>}</span>;}
const Empty=({txt="No data yet — send jams with score data"})=><div style={{textAlign:"center",padding:"30px 0",color:T.muted,fontSize:13}}>{txt}</div>;
const Btn=({children,onClick,primary,sm,ghost,disabled,style={}})=><button disabled={disabled} onClick={onClick} style={{padding:sm?"4px 11px":"7px 16px",fontSize:sm?12:13,fontWeight:600,borderRadius:8,cursor:disabled?"default":"pointer",transition:"all .1s",opacity:disabled?.4:1,border:`1.5px solid ${primary?T.accent:ghost?"transparent":T.border}`,background:primary?T.accent:ghost?"transparent":"#fff",color:primary?"#fff":ghost?T.muted:T.sub,...style}}>{children}</button>;
function CounterBtns({label,val,max,onChange,color=T.accent}){const dots=Array.from({length:max},(_,i)=>i<val);return<div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}><div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:".05em"}}>{label}</div><div style={{display:"flex",gap:4}}>{dots.map((u,i)=><div key={i} style={{width:10,height:10,borderRadius:50,background:u?color:T.border,cursor:"pointer"}} onClick={()=>onChange(u?i:i+1)}/>)}</div><div style={{display:"flex",gap:4}}><button onClick={()=>onChange(Math.max(0,val-1))} style={{background:"transparent",border:`1px solid ${T.border}`,borderRadius:5,padding:"1px 7px",cursor:"pointer",fontSize:12,color:T.muted}}>−</button><span className="n" style={{fontSize:13,fontWeight:700,color,minWidth:16,textAlign:"center"}}>{val}</span><button onClick={()=>onChange(Math.min(max,val+1))} style={{background:color,border:"none",borderRadius:5,padding:"1px 7px",cursor:"pointer",fontSize:12,color:"#fff"}}>+</button></div></div>;}

/* ─── Main ───────────────────────────────────────────────── */
export default function BenchBoss(){
  const [tab,setTab]       = useState("game");
  const [charter,setCharter] = useState(ROSTER);
  const [gameRoster,setGR] = useState(new Set(ROSTER.slice(0,15).map(s=>s.id)));

  // Pack assignments  {skId: 1 | 2 | 0}
  const [packAssign,setPackAssign] = useState({});
  const [packNames,setPackNames]   = useState({1:"Pack A",2:"Pack B"});

  // Game
  const [period,setPeriod] = useState(1);
  const [jamNum,setJamNum] = useState(1);
  const [score,setScore]   = useState({home:0,away:0});
  const [homeName,setHN]   = useState("HOME");
  const [awayName,setAN]   = useState("AWAY");
  const [powerJam,setPJ]   = useState({home:false,away:false});
  const [lead,setLead]     = useState(null);
  const [toHome,setToH]    = useState(0);
  const [toAway,setToA]    = useState(0);
  const [orHome,setOrH]    = useState(0);
  const [orAway,setOrA]    = useState(0);

  // Lineups
  const [currLU,setCurrLU] = useState(EMPTY());
  const [nextLU,setNextLU] = useState(EMPTY());
  const [selSlot,setSelSlot] = useState(null);

  // Jam entry
  const [jamUs,setJamUs]   = useState("");
  const [jamThem,setJamThem] = useState("");
  const [oppJ,setOppJ]     = useState("");
  const [oppPack,setOppPack] = useState("");

  // Penalties
  const [penalties,setPens] = useState([]);
  const [penModal,setPenModal] = useState(null);
  const [oppPens,setOppPens] = useState([]);
  const [oppPM,setOppPM]   = useState(false);
  const [oppPNum,setOppPNum] = useState("");
  const [oppPType,setOppPType] = useState("");

  // History & rotation
  const [history,setHistory] = useState([]);
  const [jRot,setJRot]     = useState(ROSTER.filter(s=>s.roles.includes("J")).slice(0,5).map(s=>s.id));
  const [rotIdx,setRotIdx] = useState(0);
  const [statsTab,setST]   = useState("score");

  // Derived
  const byId    = useMemo(()=>Object.fromEntries(charter.map(s=>[s.id,s])),[charter]);
  const active  = charter.filter(s=>gameRoster.has(s.id));
  const inBox   = penalties.filter(p=>!p.served).map(p=>p.skId);
  const unserved= penalties.filter(p=>!p.served);
  const canSend = luIds(nextLU).length>=4;
  const stats   = useMemo(()=>computeStats(history,byId,[...gameRoster]),[history,byId,gameRoster]);

  // Penalty counts per skater
  const penCount = useMemo(()=>penalties.reduce((m,p)=>{m[p.skId]=(m[p.skId]||0)+1;return m;},{}),[penalties]);

  // Recent form: average net per jam over last 6 appearances
  const streakInfo = useMemo(()=>{
    const recent={};
    history.slice(-10).forEach(jh=>{
      if(jh.ourPts==null)return;
      const net=(jh.ourPts||0)-(jh.theirPts||0);
      luIds(jh.lu).forEach(id=>{if(!recent[id])recent[id]=[];recent[id].push(net);});
    });
    const out={};
    Object.entries(recent).forEach(([id,nets])=>{
      if(nets.length>=2){const avg=nets.reduce((a,b)=>a+b,0)/nets.length;out[+id]={avg,hot:avg>1.5,cold:avg<-1.5};}
    });
    return out;
  },[history]);

  // Smart lineup suggestions based on current nextLU selections
  const suggestions = useMemo(()=>{
    const tips=[];
    const current=luIds(nextLU);
    const available=active.filter(s=>!inBox.includes(s.id)&&!current.includes(s.id));

    // Best pivot for selected jammer
    if(nextLU.J&&!nextLU.P&&stats.jammerPivot?.length){
      const best=stats.jammerPivot.filter(e=>e.jId===nextLU.J&&e.jams>=1&&gameRoster.has(e.pId)&&!inBox.includes(e.pId))[0];
      if(best){const sk=byId[best.pId];tips.push({icon:"🎯",col:T.amber,label:"Best pivot",body:`#${sk?.num} ${sk?.name} with ${byId[nextLU.J]?.name} — ${f1(best.netPJ)}/jam (${best.jams}j)`});}
    }

    // Best pack blockers for selected jammer
    if(nextLU.J&&stats.jammerPack?.length){
      const best=stats.jammerPack.filter(e=>e.jId===nextLU.J&&e.jams>=2)[0];
      if(best){
        const notYet=best.members.filter(id=>!current.includes(id)&&gameRoster.has(id)&&!inBox.includes(id));
        if(notYet.length>0)tips.push({icon:"⚡",col:T.accent,label:"Hot with jammer",body:`${byId[nextLU.J]?.name} + this pack combo: ${f1(best.netPJ)}/jam — add ${notYet.map(id=>`#${byId[id]?.num||"?"}`).join(" ")}`});
      }
    }

    // Pack A vs Pack B performance reminder
    if(nextLU.J&&Object.keys(packAssign).length>0){
      const p1Jams=history.filter(jh=>jh.lu.J===nextLU.J&&jh.ourPts!=null&&[jh.lu.P,...jh.lu.B].filter(Boolean).some(id=>packAssign[id]===1));
      const p2Jams=history.filter(jh=>jh.lu.J===nextLU.J&&jh.ourPts!=null&&[jh.lu.P,...jh.lu.B].filter(Boolean).some(id=>packAssign[id]===2));
      const avg=(arr)=>arr.length?arr.reduce((s,jh)=>(s+(jh.ourPts||0)-(jh.theirPts||0)),0)/arr.length:null;
      const a1=avg(p1Jams),a2=avg(p2Jams);
      if(a1!=null&&a2!=null&&Math.abs(a1-a2)>0.8){
        const better=a1>a2?packNames[1]:packNames[2];
        const diff=Math.abs(a1-a2);
        tips.push({icon:"📋",col:T.green,label:"Pack match",body:`${byId[nextLU.J]?.name} performs better with ${better} (${f1(diff)} pts/jam difference)`});
      }
    }

    // Best blocker pair for current pack slot
    if(selSlot&&selSlot.startsWith("B")&&current.filter(Boolean).length>=2&&stats.pairs?.length){
      const inPackAlready=current.filter(id=>id!==nextLU.J);
      const bestPair=stats.pairs.filter(p=>p.jams>=2&&inPackAlready.some(id=>p.ids.includes(id))).sort((a,b)=>b.netPJ-a.netPJ)[0];
      if(bestPair){
        const addId=bestPair.ids.find(id=>!current.includes(id)&&gameRoster.has(id)&&!inBox.includes(id));
        if(addId)tips.push({icon:"🤝",col:T.sky,label:"Strong pair",body:`#${byId[addId]?.num} ${byId[addId]?.name} pairs well with your pack — ${f1(bestPair.netPJ)}/jam together`});
      }
    }

    // Hot streakers available
    Object.entries(streakInfo).forEach(([id,info])=>{
      if(info.hot&&gameRoster.has(+id)&&!current.includes(+id)&&!inBox.includes(+id)){
        const sk=byId[+id];
        if(sk)tips.push({icon:"🔥",col:"#ea580c",label:"Hot streak",body:`#${sk.num} ${sk.name} averaging ${f1(info.avg)}/jam recently — consider using`});
      }
    });

    // Cold warning for someone already in next lineup
    current.forEach(id=>{
      const info=streakInfo[id];
      if(info?.cold){const sk=byId[id];tips.push({icon:"❄️",col:T.muted,label:"Cold run",body:`#${sk?.num} ${sk?.name} is on a tough run (avg ${f1(info.avg)}/jam) — may want to rest`});}
    });

    return tips.slice(0,4);
  },[nextLU,selSlot,stats,packAssign,packNames,streakInfo,active,byId,inBox,gameRoster,history]);

  const skStatus = id=>inBox.includes(id)?"box":luIds(currLU).includes(id)?"track":luIds(nextLU).includes(id)?"next":"avail";
  const skCol    = {box:T.red,track:T.sky,next:T.amber,avail:T.green};
  const skLbl    = {box:"In box",track:"On track",next:"Next jam",avail:"Ready"};

  // Pack display helpers
  function cyclePackAssign(skId,e){
    e.stopPropagation();
    setPackAssign(m=>{const cur=m[skId]||0;return{...m,[skId]:cur>=2?0:cur+1};});
  }
  const skPack = id => packAssign[id]||0; // 0,1,2

  function clickSlot(s){setSelSlot(p=>p===s?null:s);}
  function clickSk(id){
    if(!selSlot){setPenModal(id);return;}
    if(inBox.includes(id))return;
    setNextLU(lu=>setS(clrId(lu,id),selSlot,id));
    const i=SLOTS.indexOf(selSlot);setSelSlot(i<4?SLOTS[i+1]:null);
  }
  function clrSlot(s){setNextLU(lu=>setS(lu,s,null));setSelSlot(s);}
  function nextJ(){const ni=(rotIdx+1)%jRot.length;setNextLU(lu=>setS(lu,"J",jRot[ni]));setRotIdx(ni);}

  function sendJam(){
    if(!canSend)return;
    const ourPts=jamUs.trim()?parseInt(jamUs):null;
    const theirPts=jamThem.trim()?parseInt(jamThem):null;
    const oppBlks=oppPack.split(/[,\s]+/).map(s=>s.trim()).filter(Boolean);
    if(nextLU.J&&jRot.includes(nextLU.J))setRotIdx(jRot.indexOf(nextLU.J));
    setHistory(h=>[...h,{jam:jamNum,period,lu:{...nextLU,B:[...nextLU.B]},homeScore:score.home,awayScore:score.away,ourPts,theirPts,oppJammer:oppJ.trim()||null,oppBlockers:oppBlks.length?oppBlks:null,lead,powerJam:{...powerJam}}]);
    if(ourPts!=null)setScore(s=>({...s,home:s.home+ourPts}));
    if(theirPts!=null)setScore(s=>({...s,away:s.away+theirPts}));
    setCurrLU({...nextLU,B:[...nextLU.B]});
    setNextLU(EMPTY());setJamNum(n=>n+1);setPJ({home:false,away:false});setLead(null);setSelSlot(null);
    setJamUs("");setJamThem("");setOppJ("");setOppPack("");
  }

  function addPen(type){setPens(p=>[...p,{id:Date.now(),skId:penModal,type,jam:jamNum,served:false}]);setPenModal(null);}
  function addOppPen(){if(!oppPNum.trim()||!oppPType)return;setOppPens(p=>[...p,{id:Date.now(),num:oppPNum.trim(),type:oppPType,jam:jamNum,period}]);setOppPNum("");setOppPType("");setOppPM(false);}
  function moveRot(i,d){const j=i+d;if(j<0||j>=jRot.length)return;setJRot(r=>{const a=[...r];[a[i],a[j]]=[a[j],a[i]];return a;});}

  const inp=(w=80)=>({width:w,padding:"6px 10px",border:`1.5px solid ${T.border}`,borderRadius:8,fontSize:12,color:T.text,background:"#fff"});

  /* ──────────── SKATER CHIP ──────────── */
  function SkaterChip({sk,onClick}){
    const st    = skStatus(sk.id);
    const col   = skCol[st];
    const inN   = luIds(nextLU).includes(sk.id);
    const pc    = skPack(sk.id);
    const pens  = penCount[sk.id]||0;
    const streak= streakInfo[sk.id];
    const foulDanger = pens>=6;
    const foulWarn   = pens===5;
    const foulNote   = pens>=3&&pens<5;

    // Border: pack color if assigned, else status
    const borderColor = pc>0 ? PACK[pc].color : (inN?col:col+"44");
    const borderWidth = pc>0||inN ? "2px" : "1.5px";

    return(
      <div onClick={()=>onClick(sk.id)}
        className={foulDanger?"foul-danger":""}
        style={{
          position:"relative",padding:"8px 10px 7px",borderRadius:10,
          cursor:st==="box"?"default":"pointer",background:pc>0?PACK[pc].bg:"#fff",
          border:`${borderWidth} solid ${foulDanger?T.red:foulWarn?"#ea580c":borderColor}`,
          opacity:st==="box"?.4:1,minWidth:84,maxWidth:110,transition:"all .1s",
          boxShadow:foulDanger?"inset 0 0 0 1px rgba(220,38,38,.2)":"none"
        }}>

        {/* Pack indicator dot — clickable to cycle */}
        <div onClick={e=>cyclePackAssign(sk.id,e)} style={{
          position:"absolute",top:5,right:6,
          fontSize:pc>0?13:9,lineHeight:1,cursor:"pointer",
          color:pc>0?PACK[pc].color:T.border,userSelect:"none",
          title:"Click to assign pack"
        }}>{pc>0?PACK[pc].emoji:"●"}</div>

        {/* Number row */}
        <div style={{display:"flex",alignItems:"baseline",gap:4,paddingRight:16}}>
          <span className="n" style={{fontSize:17,fontWeight:700,color:foulDanger?T.red:foulWarn?"#ea580c":col,lineHeight:1}}>{sk.num}</span>
          {streak?.hot && <span style={{fontSize:9,color:"#ea580c",lineHeight:1}}>🔥</span>}
          {streak?.cold && <span style={{fontSize:9,color:T.muted,lineHeight:1}}>❄️</span>}
        </div>

        {/* Name */}
        <div style={{fontSize:10,fontWeight:600,marginTop:2,color:T.text,overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis",maxWidth:80}}>{sk.name}</div>

        {/* Status row */}
        <div style={{display:"flex",justifyContent:"space-between",marginTop:3,alignItems:"center",gap:2}}>
          <span style={{fontSize:8,fontWeight:700,color:foulDanger?T.red:foulWarn?"#ea580c":col,letterSpacing:".03em"}}>{skLbl[st].toUpperCase()}</span>
          <span className="n" style={{fontSize:8,color:T.muted}}>{sk.roles.join("")}</span>
        </div>

        {/* Penalty warning badge */}
        {pens>=3&&(
          <div style={{
            marginTop:4,padding:"2px 5px",borderRadius:6,
            background:foulDanger?T.red:foulWarn?"#ea580c":T.amber+"33",
            color:foulDanger?"#fff":foulWarn?"#fff":T.amber,
            fontSize:9,fontWeight:700,textAlign:"center",lineHeight:1.3
          }}>
            {foulDanger?`⚠ ${pens} — FOUL OUT!`:foulWarn?`⚠ ${pens} — 2 FROM OUT`:`${pens} pens`}
          </div>
        )}

        {/* Pack label if assigned */}
        {pc>0&&(
          <div style={{marginTop:3,fontSize:8,fontWeight:700,color:PACK[pc].color,letterSpacing:".04em"}}>
            {packNames[pc].toUpperCase()}
          </div>
        )}
      </div>
    );
  }

  /* ──────────── GAME TAB ──────────── */
  function GameTab(){return(
    <div style={{display:"flex",flexDirection:"column",gap:12}}>
      {/* Scoreboard */}
      <Card style={{padding:"14px 20px"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:16}}>
          <ScoreBlock name={awayName} setName={setAN} val={score.away} onChange={v=>setScore(s=>({...s,away:Math.max(0,v)}))} />
          <div style={{textAlign:"center",flex:1,minWidth:120}}>
            <div style={{fontSize:10,color:T.muted,fontWeight:700,letterSpacing:".1em",marginBottom:4}}>PERIOD · JAM</div>
            <div className="n" style={{fontSize:44,fontWeight:700,lineHeight:1,letterSpacing:"-.02em"}}>{period} · {String(jamNum).padStart(2,"0")}</div>
            <div style={{display:"flex",gap:6,justifyContent:"center",marginTop:6}}>
              <Btn sm onClick={()=>setPeriod(p=>Math.max(1,p-1))}>◀ P{period-1||"—"}</Btn>
              <Btn sm onClick={()=>setPeriod(p=>Math.min(2,p+1))}>P{period+1<=2?period+1:"—"} ▶</Btn>
            </div>
          </div>
          <ScoreBlock name={homeName} setName={setHN} val={score.home} onChange={v=>setScore(s=>({...s,home:Math.max(0,v)}))} accent />
          <div style={{display:"flex",flexDirection:"column",gap:6,paddingLeft:16,borderLeft:`1px solid ${T.border}`}}>
            {[["home",homeName],["away",awayName]].map(([k,n])=>(
              <button key={k} onClick={()=>setPJ(p=>({...p,[k]:!p[k]}))} style={{padding:"4px 12px",borderRadius:8,fontSize:12,fontWeight:600,cursor:"pointer",border:`1.5px solid ${powerJam[k]?T.amber:T.border}`,background:powerJam[k]?T.amberBg:"transparent",color:powerJam[k]?T.amber:T.muted}}>⚡ {n}</button>
            ))}
          </div>
        </div>
      </Card>

      {/* Resources */}
      <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
        <Card style={{padding:"12px 20px",flex:1,minWidth:160}}>
          <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:".1em",marginBottom:10}}>TIMEOUTS</div>
          <div style={{display:"flex",gap:24}}><CounterBtns label={homeName} val={toHome} max={MAX_TO} onChange={setToH} color={T.sky}/><CounterBtns label={awayName} val={toAway} max={MAX_TO} onChange={setToA} color={T.muted}/></div>
        </Card>
        <Card style={{padding:"12px 20px",flex:1,minWidth:160}}>
          <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:".1em",marginBottom:10}}>OFFICIAL REVIEWS P{period}</div>
          <div style={{display:"flex",gap:24,alignItems:"flex-end"}}><CounterBtns label={homeName} val={orHome} max={MAX_OR} onChange={setOrH} color={T.sky}/><CounterBtns label={awayName} val={orAway} max={MAX_OR} onChange={setOrA} color={T.muted}/><Btn sm onClick={()=>{setOrH(0);setOrA(0);}} style={{color:T.muted,marginBottom:2}}>Reset</Btn></div>
        </Card>
        {/* Pack legend */}
        <Card style={{padding:"12px 16px",display:"flex",gap:16,alignItems:"center"}}>
          <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:".1em",flexShrink:0}}>PACKS</div>
          {[1,2].map(p=>(
            <div key={p} style={{display:"flex",alignItems:"center",gap:5}}>
              <span style={{fontSize:14}}>{PACK[p].emoji}</span>
              <input value={packNames[p]} onChange={e=>setPackNames(n=>({...n,[p]:e.target.value}))}
                style={{border:"none",borderBottom:`1.5px solid ${PACK[p].color}`,background:"transparent",color:PACK[p].color,fontWeight:700,fontSize:12,width:68,padding:"1px 2px"}} />
              <span style={{fontSize:11,color:T.muted}}>{active.filter(s=>packAssign[s.id]===p).length} skaters</span>
            </div>
          ))}
          <span style={{fontSize:11,color:T.muted}}>tap ● on chip to assign</span>
        </Card>
        <button onClick={()=>setOppPM(true)} style={{padding:"0 18px",borderRadius:12,border:`1.5px dashed ${T.border}`,background:"transparent",color:T.muted,cursor:"pointer",fontSize:12,fontWeight:600,flexShrink:0}}>+ Opp penalty</button>
      </div>

      {/* Main 3-col */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1.3fr 1fr",gap:12}}>
        <Card>
          <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:".1em",marginBottom:12}}>CURRENT JAM</div>
          <LineupRows lu={currLU} byId={byId} packAssign={packAssign} packNames={packNames}/>
        </Card>
        <Card style={{borderColor:selSlot?T.accent:T.border,borderWidth:selSlot?"2px":"1px"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <span style={{fontSize:10,fontWeight:700,color:selSlot?T.accent:T.muted,letterSpacing:".1em"}}>NEXT JAM {selSlot?`— pick ${SL_LABEL[selSlot]}`:""}</span>
          </div>
          {SLOTS.map(slot=>{
            const id=getS(nextLU,slot);const sk=id?byId[id]:null;const isSel=selSlot===slot;
            const pc=id?skPack(id):0;
            return(
              <div key={slot} onClick={()=>clickSlot(slot)} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 10px",borderRadius:8,cursor:"pointer",marginBottom:5,
                background:isSel?SL_COLOR[slot]+"18":pc>0?PACK[pc].bg:T.bg,
                border:`${isSel?"2":"1"}px solid ${isSel?SL_COLOR[slot]:pc>0?PACK[pc].color:T.border}`}}>
                <span style={{fontSize:9,fontWeight:700,color:SL_COLOR[slot],width:42,flexShrink:0}}>{SL_LABEL[slot].toUpperCase()}</span>
                {sk?(<>
                  {pc>0&&<span style={{fontSize:11}}>{PACK[pc].emoji}</span>}
                  <span className="n" style={{fontSize:13,fontWeight:600,color:SL_COLOR[slot]}}>{sk.num}</span>
                  <span style={{fontSize:13,flex:1,overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis"}}>{sk.name}</span>
                  {streakInfo[id]?.hot&&<span style={{fontSize:10}}>🔥</span>}
                  {(penCount[id]||0)>=5&&<span style={{fontSize:9,color:T.red,fontWeight:700}}>⚠{penCount[id]}</span>}
                  <button onClick={e=>{e.stopPropagation();clrSlot(slot);}} style={{background:"transparent",border:"none",color:T.muted,fontSize:16,cursor:"pointer",padding:"0 2px"}}>×</button>
                </>):<span style={{fontSize:11,color:isSel?SL_COLOR[slot]:T.muted}}>{isSel?"← tap a skater":"empty"}</span>}
              </div>
            );
          })}
          <div style={{borderTop:`1px solid ${T.divider}`,marginTop:12,paddingTop:10,display:"flex",flexDirection:"column",gap:6}}>
            <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
              <input value={jamUs}   onChange={e=>setJamUs(e.target.value)}   placeholder="Our pts"  style={inp(72)}/>
              <input value={jamThem} onChange={e=>setJamThem(e.target.value)} placeholder="Opp pts"  style={inp(72)}/>
              {[["us","Lead ✓"],["them","Them ✓"]].map(([k,l])=>(
                <button key={k} onClick={()=>setLead(x=>x===k?null:k)} style={{padding:"5px 9px",borderRadius:8,fontSize:11,fontWeight:600,cursor:"pointer",border:`1.5px solid ${lead===k?T.accent:T.border}`,background:lead===k?T.accentBg:"transparent",color:lead===k?T.accent:T.muted}}>{l}</button>
              ))}
            </div>
            <div style={{display:"flex",gap:6}}>
              <input value={oppJ}    onChange={e=>setOppJ(e.target.value)}    placeholder="Opp J #"  style={inp(76)}/>
              <input value={oppPack} onChange={e=>setOppPack(e.target.value)} placeholder="Opp pack 7,42,88…" style={{...inp(),flex:1}}/>
            </div>
          </div>
          <div style={{display:"flex",gap:6,marginTop:10}}>
            <Btn sm onClick={nextJ} style={{flex:1}}>↻ Next J</Btn>
            <Btn primary disabled={!canSend} onClick={sendJam} style={{flex:2}}>Send jam →</Btn>
          </div>
        </Card>
        <Card>
          <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:".1em",marginBottom:12}}>JAMMER ROTATION</div>
          {jRot.map((id,i)=>{const sk=byId[id];if(!sk)return null;const curr=i===rotIdx,nxt=i===(rotIdx+1)%jRot.length;return(
            <div key={id} style={{display:"flex",alignItems:"center",gap:8,padding:"5px 8px",borderRadius:8,marginBottom:4,background:curr?T.accentBg:nxt?T.bg:"transparent",border:`1px solid ${curr?T.accent:nxt?T.border:"transparent"}`}}>
              <span style={{fontSize:9,color:T.muted,width:14}}>{i+1}</span>
              {curr&&<span style={{fontSize:9,color:T.accent}}>▶</span>}
              {nxt&&!curr&&<span style={{fontSize:9,color:T.amber}}>→</span>}
              <span className="n" style={{fontSize:13,fontWeight:600,color:curr?T.accent:T.text,width:30}}>{sk.num}</span>
              <span style={{flex:1,fontSize:12,overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis",color:curr?T.accent:T.text}}>{sk.name}</span>
              {streakInfo[id]?.hot&&<span style={{fontSize:10}}>🔥</span>}
              <div style={{display:"flex",gap:2}}><Btn sm ghost onClick={()=>moveRot(i,-1)}>↑</Btn><Btn sm ghost onClick={()=>moveRot(i,1)}>↓</Btn><Btn sm ghost onClick={()=>setJRot(r=>r.filter(x=>x!==id))} style={{color:T.red}}>×</Btn></div>
            </div>
          );})}
        </Card>
      </div>

      {/* Suggestions panel */}
      {suggestions.length>0&&(
        <Card style={{background:"#fffbeb",borderColor:"#fde68a",padding:"12px 16px"}}>
          <div style={{fontSize:10,fontWeight:700,color:T.amber,letterSpacing:".1em",marginBottom:8}}>💡 LINEUP TIPS</div>
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            {suggestions.map((tip,i)=>(
              <div key={i} style={{display:"flex",alignItems:"flex-start",gap:8,padding:"6px 10px",background:"#fff",borderRadius:8,border:`1px solid #fde68a`}}>
                <span style={{fontSize:14,flexShrink:0,marginTop:1}}>{tip.icon}</span>
                <div>
                  <span style={{fontSize:11,fontWeight:700,color:tip.col,marginRight:6}}>{tip.label}</span>
                  <span style={{fontSize:12,color:T.sub}}>{tip.body}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Skater pool */}
      <Card>
        <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:10,flexWrap:"wrap"}}>
          <span style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:".1em"}}>SKATER POOL</span>
          {selSlot
            ?<span style={{fontSize:12,color:T.accent,fontWeight:600}}>← selecting {SL_LABEL[selSlot]} <span onClick={()=>setSelSlot(null)} style={{cursor:"pointer",color:T.muted,marginLeft:6}}>cancel</span></span>
            :<span style={{fontSize:11,color:T.muted}}>Select slot above first · tap chip = add penalty · tap ● = assign pack</span>
          }
          {/* Pack member count badges */}
          <div style={{marginLeft:"auto",display:"flex",gap:6}}>
            {[1,2].map(p=>{const count=active.filter(s=>packAssign[s.id]===p&&!inBox.includes(s.id)).length;return count>0?<Tag key={p} color={PACK[p].color} bg={PACK[p].bg}>{PACK[p].emoji} {packNames[p]}: {count}</Tag>:null;})}
          </div>
        </div>
        {/* Pack group rows */}
        {[0,1,2].map(grp=>{
          const members=active.filter(s=>(packAssign[s.id]||0)===grp);
          if(!members.length)return null;
          return(
            <div key={grp} style={{marginBottom:grp<2?12:0}}>
              {grp>0&&<div style={{fontSize:10,fontWeight:700,color:PACK[grp].color,letterSpacing:".08em",marginBottom:6,display:"flex",alignItems:"center",gap:6}}>
                {PACK[grp].emoji} {packNames[grp].toUpperCase()}
                <span style={{height:1,flex:1,background:PACK[grp].color,opacity:.25}}/>
              </div>}
              {grp===0&&active.some(s=>(packAssign[s.id]||0)>0)&&<div style={{fontSize:9,color:T.muted,letterSpacing:".08em",marginBottom:6}}>UNASSIGNED</div>}
              <div style={{display:"flex",flexWrap:"wrap",gap:7}}>
                {members.map(sk=><SkaterChip key={sk.id} sk={sk} onClick={clickSk}/>)}
              </div>
            </div>
          );
        })}
      </Card>

      {/* Penalty box */}
      {unserved.length>0&&(
        <Card style={{borderColor:T.red}}>
          <div style={{fontSize:10,fontWeight:700,color:T.red,letterSpacing:".1em",marginBottom:10}}>PENALTY BOX — {unserved.length} SERVING</div>
          <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
            {unserved.map(p=>{const sk=byId[p.skId];return(
              <div key={p.id} style={{padding:"9px 13px",borderRadius:10,background:T.redBg,border:`1.5px solid ${T.border}`,minWidth:155}}>
                <div className="n" style={{fontSize:14,fontWeight:700,color:T.red}}>#{sk?.num} {sk?.name}</div>
                <div style={{fontSize:11,color:T.muted,marginTop:2}}>Jam {p.jam} · {p.type}</div>
                <button onClick={()=>setPens(pp=>pp.map(x=>x.id===p.id?{...x,served:true}:x))} style={{marginTop:7,width:"100%",padding:"4px 0",background:T.greenBg,color:T.green,border:"none",borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer"}}>✓ Served</button>
              </div>
            );})}
          </div>
        </Card>
      )}
    </div>
  );}

  /* ──────────── ROSTER TAB ──────────── */
  function RosterTab(){
    const [nn,setNN]=useState("");const [nnum,setNNum]=useState("");const [nr,setNR]=useState(["B"]);
    const rc={J:T.accent,P:T.amber,B:T.sky};
    return(
      <div style={{maxWidth:940}}>
        <div style={{marginBottom:14}}>
          <h2 style={{fontSize:20,fontWeight:700}}>Roster</h2>
          <p style={{fontSize:13,color:T.muted,marginTop:2}}>{charter.length}/20 · <span style={{fontWeight:600,color:gameRoster.size===15?T.green:T.amber}}>{gameRoster.size}/15 game day</span></p>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(190px,1fr))",gap:9,marginBottom:16}}>
          {charter.map(sk=>{const inG=gameRoster.has(sk.id);const full=gameRoster.size>=15&&!inG;const pc=skPack(sk.id);return(
            <Card key={sk.id} style={{padding:13,borderColor:inG?T.green:T.border,background:pc>0?PACK[pc].bg:T.card}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
                <div>
                  <div className="n" style={{fontSize:21,fontWeight:700,color:inG?T.green:T.muted}}>#{sk.num}</div>
                  <div style={{fontSize:13,fontWeight:600,marginTop:1}}>{sk.name}</div>
                  {pc>0&&<div style={{fontSize:10,fontWeight:700,color:PACK[pc].color,marginTop:2}}>{PACK[pc].emoji} {packNames[pc]}</div>}
                </div>
                <button onClick={()=>{setCharter(c=>c.filter(s=>s.id!==sk.id));setGR(r=>{const n=new Set(r);n.delete(sk.id);return n;});}} style={{background:"transparent",border:"none",color:T.muted,cursor:"pointer",fontSize:16,alignSelf:"flex-start"}}>×</button>
              </div>
              <div style={{display:"flex",gap:4,marginBottom:6}}>
                {["J","P","B"].map(r=><button key={r} onClick={()=>setCharter(c=>c.map(s=>s.id===sk.id?{...s,roles:s.roles.includes(r)?s.roles.filter(x=>x!==r):[...s.roles,r]}:s))} style={{flex:1,padding:"3px 0",borderRadius:6,fontSize:12,fontWeight:600,cursor:"pointer",background:sk.roles.includes(r)?rc[r]:T.bg,color:sk.roles.includes(r)?"#fff":T.muted,border:`1.5px solid ${sk.roles.includes(r)?rc[r]:T.border}`}}>{r}</button>)}
              </div>
              {/* Pack assignment */}
              <div style={{display:"flex",gap:3,marginBottom:6}}>
                {[0,1,2].map(p=>(
                  <button key={p} onClick={()=>setPackAssign(m=>({...m,[sk.id]:p}))} style={{
                    flex:p===0?0:1,padding:"2px 6px",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer",
                    background:pc===p?(p===0?T.bg:PACK[p].bg):"transparent",
                    color:pc===p?(p===0?T.muted:PACK[p].color):T.muted,
                    border:`1.5px solid ${pc===p?(p===0?T.border:PACK[p].color):T.border}`
                  }}>{p===0?"—":PACK[p].emoji+" "+packNames[p]}</button>
                ))}
              </div>
              <button onClick={()=>setGR(r=>{const n=new Set(r);inG?n.delete(sk.id):n.size<15&&n.add(sk.id);return n;})} disabled={full&&!inG} style={{width:"100%",padding:"4px 0",borderRadius:7,fontSize:12,fontWeight:600,cursor:full&&!inG?"default":"pointer",background:"transparent",border:`1.5px solid ${inG?T.border:full?T.border:T.green}`,color:inG?T.muted:full?T.muted:T.green,opacity:full&&!inG?.4:1}}>{inG?"✓ In game day":full?"Roster full":"+ Add to game"}</button>
            </Card>
          );})}
        </div>
        {charter.length<20&&(
          <Card style={{marginBottom:14}}>
            <div style={{fontSize:13,fontWeight:700,marginBottom:10}}>Add skater</div>
            <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"flex-end"}}>
              <div><div style={{fontSize:10,color:T.muted,marginBottom:3}}>Number</div><input value={nnum} onChange={e=>setNNum(e.target.value)} placeholder="42" style={{...inp(68),fontSize:15,fontFamily:"'JetBrains Mono',monospace"}}/></div>
              <div style={{flex:1,minWidth:140}}><div style={{fontSize:10,color:T.muted,marginBottom:3}}>Derby name</div><input value={nn} onChange={e=>setNN(e.target.value)} placeholder="Hit To Quit" style={{...inp(),width:"100%"}} onKeyDown={e=>{if(e.key==="Enter"&&nn.trim()&&nnum.trim()){setCharter(c=>[...c,{id:Date.now(),name:nn.trim(),num:nnum.trim(),roles:nr}]);setNN("");setNNum("");setNR(["B"]);}}} /></div>
              <div><div style={{fontSize:10,color:T.muted,marginBottom:3}}>Roles</div>
                <div style={{display:"flex",gap:4}}>{["J","P","B"].map(r=><button key={r} onClick={()=>setNR(roles=>roles.includes(r)?roles.filter(x=>x!==r):[...roles,r])} style={{width:34,padding:"6px 0",borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer",background:nr.includes(r)?rc[r]:T.bg,color:nr.includes(r)?"#fff":T.muted,border:`1.5px solid ${nr.includes(r)?rc[r]:T.border}`}}>{r}</button>)}</div></div>
              <Btn primary onClick={()=>{if(nn.trim()&&nnum.trim()){setCharter(c=>[...c,{id:Date.now(),name:nn.trim(),num:nnum.trim(),roles:nr}]);setNN("");setNNum("");setNR(["B"]);}}}>+ Add</Btn>
            </div>
          </Card>
        )}
        <Card>
          <div style={{fontSize:13,fontWeight:700,marginBottom:8}}>Jammer rotation</div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            {charter.filter(s=>s.roles.includes("J")).map(sk=>{const inR=jRot.includes(sk.id);const idx=jRot.indexOf(sk.id);return(
              <button key={sk.id} onClick={()=>setJRot(r=>inR?r.filter(x=>x!==sk.id):[...r,sk.id])} style={{padding:"4px 13px",borderRadius:8,fontSize:12,fontWeight:600,cursor:"pointer",background:inR?T.accent:T.bg,color:inR?"#fff":T.muted,border:`1.5px solid ${inR?T.accent:T.border}`}}>{inR?`${idx+1}. `:""} #{sk.num} {sk.name}</button>
            );})}
          </div>
        </Card>
      </div>
    );
  }

  /* ──────────── STATS TAB ──────────── */
  function StatsTab(){
    const{packs,pairs,jammers,jammerPivot,jammerPack,jvj,vsWall,vsOppJ,utilization,chartData,insights,total}=stats;
    const withData=history.filter(j=>j.ourPts!=null).length;
    const maxAbs=(arr,fn)=>Math.max(...arr.map(fn).map(Math.abs),1);
    const ourJs=[...new Set(jvj.map(r=>r.ourJ))];
    const theirJs=[...new Set(jvj.map(r=>r.theirJ))].sort();
    const jvjCell=(oj,tj)=>{const r=jvj.find(x=>x.ourJ===oj&&x.theirJ===tj);return r?{val:r.netPJ,jams:r.jams}:null;};
    const oppPenSummary=oppPens.reduce((m,p)=>{m[p.num]=(m[p.num]||{total:0,types:{}});m[p.num].total++;m[p.num].types[p.type]=(m[p.num].types[p.type]||0)+1;return m},{});
    const subTabs=[["score","Score & flow"],["util","Utilization"],["chemistry","Chemistry"],["matchups","Matchups"],["intel","Intel"],["log","Jam log"]];
    return(
      <div style={{maxWidth:1100}}>
        <div style={{display:"flex",gap:3,marginBottom:18,borderBottom:`1px solid ${T.border}`,paddingBottom:10,flexWrap:"wrap",alignItems:"center"}}>
          {subTabs.map(([k,l])=><button key={k} onClick={()=>setST(k)} style={{padding:"5px 14px",borderRadius:8,border:"none",cursor:"pointer",fontSize:13,background:statsTab===k?T.accent:"transparent",color:statsTab===k?"#fff":T.sub,fontWeight:statsTab===k?600:500}}>{l}</button>)}
          <span style={{marginLeft:"auto",fontSize:11,color:T.muted}}>{withData}/{total} jams with data</span>
        </div>

        {statsTab==="score"&&(
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            <Card><SecHead label="Cumulative score" sub="Running total"/>
              {!chartData.length?<Empty/>:<ResponsiveContainer width="100%" height={200}><ComposedChart data={chartData} margin={{left:0,right:10}}><CartesianGrid stroke={T.border} strokeDasharray="3 3"/><XAxis dataKey="label" tick={{fontSize:9}} interval={Math.max(0,Math.floor(chartData.length/10)-1)}/><YAxis tick={{fontSize:10}}/><Tooltip/><ReferenceLine x={chartData.find(d=>d.label.startsWith("2."))?.label} stroke={T.muted} strokeDasharray="4 2"/><Line type="monotone" dataKey="cumUs" stroke={T.sky} strokeWidth={2} dot={false} name={homeName}/><Line type="monotone" dataKey="cumThem" stroke={T.muted} strokeWidth={2} dot={false} name={awayName}/></ComposedChart></ResponsiveContainer>}
            </Card>
            <Card><SecHead label="Points per jam"/>
              {!chartData.length?<Empty/>:<ResponsiveContainer width="100%" height={180}><ComposedChart data={chartData} margin={{left:0,right:10}}><CartesianGrid stroke={T.border} strokeDasharray="3 3"/><XAxis dataKey="label" tick={{fontSize:9}} interval={Math.max(0,Math.floor(chartData.length/12)-1)}/><YAxis tick={{fontSize:10}}/><Tooltip/><Bar dataKey="us" fill={T.sky} opacity={0.8} name={homeName} radius={[2,2,0,0]}/><Bar dataKey="them" fill={T.muted} opacity={0.5} name={awayName} radius={[2,2,0,0]}/></ComposedChart></ResponsiveContainer>}
            </Card>
            <Card><SecHead label="Jam differential"/>
              {!chartData.length?<Empty/>:<ResponsiveContainer width="100%" height={140}><ComposedChart data={chartData} margin={{left:0,right:10}}><CartesianGrid stroke={T.border} strokeDasharray="3 3"/><XAxis dataKey="label" tick={{fontSize:9}} interval={Math.max(0,Math.floor(chartData.length/10)-1)}/><YAxis tick={{fontSize:10}}/><Tooltip/><ReferenceLine y={0} stroke={T.border}/><Bar dataKey="diff" radius={[2,2,0,0]} name="Net">{chartData.map((d,i)=><Cell key={i} fill={d.diff>=0?T.green:T.red} opacity={.7}/>)}</Bar></ComposedChart></ResponsiveContainer>}
            </Card>
          </div>
        )}

        {statsTab==="util"&&(
          <div><SecHead label="Skater utilization" sub="% of jams played this game"/>
            {!total?<Empty/>:(
              <Card style={{padding:0,overflow:"hidden"}}><table style={{width:"100%",borderCollapse:"collapse"}}>
                <thead><tr style={{background:T.bg}}>{["","Skater","Pack","Jams","% on","Net/jam","Penalties"].map(h=><th key={h} style={{padding:"8px 14px",textAlign:"left",fontSize:10,fontWeight:700,color:T.muted,letterSpacing:".05em",borderBottom:`1px solid ${T.border}`}}>{h}</th>)}</tr></thead>
                <tbody>{utilization.map((u,i)=>{
                  const sk=byId[u.id];if(!sk)return null;
                  const jStats=jammers.find(j=>j.id===u.id);
                  const pc=skPack(u.id);const pens=penCount[u.id]||0;
                  return(<tr key={u.id} className="tr"><td style={{padding:"7px 14px",color:T.muted,fontSize:12}}>{i+1}</td><td style={{padding:"7px 14px"}}><span className="n" style={{fontWeight:600,color:T.accent,fontSize:13}}>#{sk.num}</span> <span style={{fontSize:13}}>{sk.name}</span></td>
                    <td style={{padding:"7px 14px"}}>{pc>0?<Tag color={PACK[pc].color} bg={PACK[pc].bg}>{PACK[pc].emoji} {packNames[pc]}</Tag>:<span style={{color:T.muted,fontSize:11}}>—</span>}</td>
                    <td style={{padding:"7px 14px"}}><span className="n" style={{fontWeight:600,fontSize:14}}>{u.jams}</span></td>
                    <td style={{padding:"7px 14px"}}><div style={{display:"flex",alignItems:"center",gap:8}}><div style={{width:70,height:5,background:T.border,borderRadius:3}}><div style={{height:5,borderRadius:3,background:u.pct>60?T.green:u.pct>30?T.sky:T.muted,width:`${u.pct}%`}}/></div><span className="n" style={{fontSize:12,color:T.sub,minWidth:28}}>{fmtPct(u.pct)}</span></div></td>
                    <td style={{padding:"7px 14px"}}>{jStats?<NetPill val={jStats.netPJ}/>:<span style={{color:T.muted,fontSize:11}}>—</span>}</td>
                    <td style={{padding:"7px 14px"}}>{pens>0?<span style={{fontSize:11,fontWeight:700,color:pens>=6?T.red:pens>=5?"#ea580c":T.amber}}>{pens>=6?"⚠ "+pens+" FOUL OUT":pens>=5?"⚠ "+pens:pens}</span>:<span style={{color:T.muted,fontSize:11}}>0</span>}</td>
                  </tr>);
                })}</tbody>
              </table></Card>
            )}
          </div>
        )}

        {statsTab==="chemistry"&&(
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            {insights.length>0&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:8}}>{insights.slice(0,6).map((ins,i)=>{const cols={green:[T.greenBg,T.green],red:[T.redBg,T.red],blue:[T.accentBg,T.accent],amber:[T.amberBg,T.amber]};const[bg,col]=cols[ins.type]||cols.blue;return(<div key={i} style={{background:bg,borderRadius:10,padding:"11px 14px",border:`1px solid ${col}22`}}><div style={{fontWeight:700,fontSize:13,color:col,marginBottom:4}}>{ins.title}</div><div style={{fontSize:12,color:T.text,lineHeight:1.5}}>{ins.body}</div></div>);})}</div>}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
              <Card><SecHead label="Jammer + Pivot chemistry"/>
                {!jammerPivot.length?<Empty txt="Enter pts + lineups to see chemistry"/>:jammerPivot.map((e,i)=>{const j=byId[e.jId],p=byId[e.pId];if(!j||!p)return null;return(<div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"6px 0",borderBottom:i<jammerPivot.length-1?`1px solid ${T.divider}`:"none"}}><span style={{fontSize:11,color:T.muted,width:18}}>{i+1}</span><div style={{flex:1}}><div style={{fontSize:13,fontWeight:600}}><span style={{color:T.accent}}>J #{j.num}</span> + <span style={{color:T.amber}}>P #{p.num}</span></div><div style={{fontSize:11,color:T.muted,marginTop:1}}>{j.name} + {p.name} · {e.jams}j</div></div><NetBar val={e.netPJ} max={maxAbs(jammerPivot,x=>x.netPJ)}/></div>);})}
              </Card>
              <Card><SecHead label="Jammer + Pack combos"/>
                {!jammerPack.length?<Empty txt="Enter pts + lineups to see chemistry"/>:jammerPack.slice(0,8).map((e,i)=>{const j=byId[e.jId];if(!j)return null;return(<div key={i} style={{padding:"7px 0",borderBottom:i<Math.min(jammerPack.length,8)-1?`1px solid ${T.divider}`:"none"}}><div style={{display:"flex",alignItems:"flex-start",gap:8}}><span style={{fontSize:11,color:T.muted,width:18,flexShrink:0,marginTop:2}}>{i+1}</span><div style={{flex:1}}><div style={{fontSize:12,fontWeight:600,color:T.accent,marginBottom:3}}>J #{j.num} {j.name}</div><Chips ids={e.members} byId={byId}/><div style={{fontSize:10,color:T.muted,marginTop:3}}>{e.jams} jams</div></div><NetBar val={e.netPJ} max={maxAbs(jammerPack,x=>x.netPJ)}/></div></div>);})}
              </Card>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
              <Card><SecHead label="Pack combinations"/>
                {!packs.length?<Empty/>:packs.slice(0,8).map((p,i)=>(<div key={p.key} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 0",borderBottom:i<Math.min(packs.length,8)-1?`1px solid ${T.divider}`:"none"}}><span style={{fontSize:11,color:T.muted,width:18}}>{i+1}</span><div style={{flex:1}}><Chips ids={p.members} byId={byId}/><div style={{fontSize:10,color:T.muted,marginTop:2}}>{p.jams} jams</div></div><NetBar val={p.netPJ} max={maxAbs(packs,x=>x.netPJ)}/></div>))}
              </Card>
              <Card><SecHead label="Blocker pairs"/>
                {!pairs.length?<Empty/>:(<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6}}>
                  <div><div style={{fontSize:10,fontWeight:700,color:T.green,marginBottom:6}}>STRONGEST</div>{pairs.filter(p=>p.jams>=2).slice(0,6).map((p,i)=>(<div key={p.label} style={{padding:"5px 0",borderBottom:`1px solid ${T.divider}`}}><div style={{fontSize:11,fontWeight:600}}>{p.ids.map(id=>`#${byId[id]?.num}`).join(" + ")}</div><div style={{display:"flex",justifyContent:"space-between",marginTop:1}}><span style={{fontSize:10,color:T.muted}}>{p.jams}j</span><NetPill val={p.netPJ}/></div></div>))}</div>
                  <div><div style={{fontSize:10,fontWeight:700,color:T.red,marginBottom:6}}>WEAKEST</div>{[...pairs].filter(p=>p.jams>=2).reverse().slice(0,6).map((p,i)=>(<div key={p.label} style={{padding:"5px 0",borderBottom:`1px solid ${T.divider}`}}><div style={{fontSize:11,fontWeight:600}}>{p.ids.map(id=>`#${byId[id]?.num}`).join(" + ")}</div><div style={{display:"flex",justifyContent:"space-between",marginTop:1}}><span style={{fontSize:10,color:T.muted}}>{p.jams}j</span><NetPill val={p.netPJ}/></div></div>))}</div>
                </div>)}
              </Card>
            </div>
          </div>
        )}

        {statsTab==="matchups"&&(
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            <Card><SecHead label="Jammer v jammer" sub="Net pts/jam — our jammers (rows) vs their jammers (columns)"/>
              {!jvj.length?<Empty txt="Enter opp jammer # each jam to build this view"/>:(
                <div style={{overflowX:"auto"}}><table style={{borderCollapse:"collapse"}}>
                  <thead><tr><th style={{padding:"6px 12px",fontSize:10,fontWeight:700,color:T.muted,textAlign:"left",borderBottom:`1px solid ${T.border}`}}>Our J \ Their J</th>{theirJs.map(tj=><th key={tj} style={{padding:"6px 12px",fontSize:11,fontWeight:700,color:T.text,textAlign:"center",borderBottom:`1px solid ${T.border}`}}>#{tj}</th>)}</tr></thead>
                  <tbody>{ourJs.map(oj=>{const sk=byId[oj];return(<tr key={oj}><td style={{padding:"7px 12px",borderBottom:`1px solid ${T.divider}`}}><span className="n" style={{fontWeight:700,color:T.accent,fontSize:13}}>#{sk?.num}</span> <span style={{fontSize:12,color:T.sub}}>{sk?.name}</span></td>{theirJs.map(tj=>{const cell=jvjCell(oj,tj);return(<td key={tj} style={{padding:"7px 12px",textAlign:"center",borderBottom:`1px solid ${T.divider}`,background:cell?T.netBg(cell.val):"transparent"}}>{cell?<div><div className="n" style={{fontSize:13,fontWeight:700,color:T.netColor(cell.val)}}>{f1(cell.val)}</div><div style={{fontSize:9,color:T.muted}}>{cell.jams}j</div></div>:<span style={{color:T.border}}>—</span>}</td>);})}</tr>);})}</tbody>
                </table></div>
              )}
            </Card>
            {Object.keys(vsWall).length>0&&(<Card><SecHead label="Our jammer vs opposing wall"/>
              {Object.entries(vsWall).map(([jid,walls])=>{const sk=byId[+jid];if(!sk)return null;const rows=Object.values(walls).map(d=>({...d,netPJ:(d.ourPts-d.theirPts)/d.jams})).sort((a,b)=>b.netPJ-a.netPJ);return(<div key={jid} style={{marginBottom:14,paddingBottom:14,borderBottom:`1px solid ${T.divider}`}}><div style={{fontWeight:700,fontSize:14,color:T.accent,marginBottom:8}}>#{sk.num} {sk.name}</div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{rows.map((row,i)=>(<div key={i} style={{background:T.netBg(row.netPJ),borderRadius:10,padding:"8px 12px",minWidth:130}}><div style={{fontSize:10,color:T.muted,marginBottom:4}}>{row.wall.split(",").map(n=>`#${n}`).join(" ")}</div><div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}><NetPill val={row.netPJ}/><span style={{fontSize:10,color:T.muted}}>{row.jams}j</span></div></div>))}</div></div>);})}
            </Card>)}
          </div>
        )}

        {statsTab==="intel"&&(
          <div style={{display:"flex",flexDirection:"column",gap:14}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:4}}><SecHead label="Opponent intelligence" sub="Their penalty patterns"/><button onClick={()=>setOppPM(true)} style={{padding:"6px 16px",background:T.accent,color:"#fff",border:"none",borderRadius:8,fontSize:13,fontWeight:600,cursor:"pointer",marginBottom:14}}>+ Add opp penalty</button></div>
            {!oppPens.length?<Card style={{padding:40,textAlign:"center"}}><Empty txt="No opponent penalties logged yet"/></Card>:(<>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))",gap:10,marginBottom:6}}>{Object.entries(oppPenSummary).sort((a,b)=>b[1].total-a[1].total).map(([num,s])=>(<Card key={num} style={{padding:14}}><div className="n" style={{fontSize:20,fontWeight:700,color:T.red}}>#{num}</div><div style={{fontSize:32,fontWeight:700,color:T.red,margin:"6px 0 2px"}}>{s.total}</div><div style={{fontSize:10,color:T.muted,marginBottom:8}}>PENALTIES</div>{Object.entries(s.types).map(([t,c])=>(<div key={t} style={{display:"flex",justifyContent:"space-between",fontSize:11,color:T.sub,padding:"2px 0",borderTop:`1px solid ${T.divider}`}}><span>{t}</span><span style={{color:T.red,fontWeight:600}}>{c}×</span></div>))}</Card>))}</div>
              <Card style={{padding:0,overflow:"hidden"}}><table style={{width:"100%",borderCollapse:"collapse"}}><thead><tr style={{background:T.bg}}>{["Jam","P","#","Penalty"].map(h=><th key={h} style={{padding:"7px 14px",textAlign:"left",fontSize:10,fontWeight:700,color:T.muted,letterSpacing:".05em",borderBottom:`1px solid ${T.border}`}}>{h}</th>)}</tr></thead><tbody>{[...oppPens].reverse().map(p=>(<tr key={p.id} className="tr"><td style={{padding:"7px 14px"}}><span className="n" style={{fontSize:12,color:T.muted}}>{p.jam}</span></td><td style={{padding:"7px 14px"}}><span style={{fontSize:12}}>P{p.period}</span></td><td style={{padding:"7px 14px"}}><span className="n" style={{fontWeight:700,color:T.red}}>#{p.num}</span></td><td style={{padding:"7px 14px"}}><span style={{fontSize:12}}>{p.type}</span></td></tr>))}</tbody></table></Card>
            </>)}
          </div>
        )}

        {statsTab==="log"&&(
          <div><SecHead label="Jam log" sub={`${history.length} jams`}/>
            {!history.length?<Card style={{padding:40,textAlign:"center"}}><Empty/></Card>:(
              <Card style={{padding:0,overflow:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",minWidth:700}}>
                <thead><tr style={{background:T.bg}}>{["Jam","Jammer","Pack","Opp J","Opp wall","Pts","Net","Lead"].map(h=><th key={h} style={{padding:"7px 14px",textAlign:"left",fontSize:10,fontWeight:700,color:T.muted,letterSpacing:".05em",borderBottom:`1px solid ${T.border}`,whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
                <tbody>{[...history].reverse().map(jh=>{const j=byId[jh.lu.J];const net=(jh.ourPts??0)-(jh.theirPts??0);return(
                  <tr key={jh.jam} className="tr" style={{borderBottom:`1px solid ${T.divider}`}}>
                    <td style={{padding:"7px 14px"}}><span className="n" style={{fontSize:11,color:T.muted}}>P{jh.period}·{String(jh.jam).padStart(2,"0")}</span></td>
                    <td style={{padding:"7px 14px"}}><span className="n" style={{fontWeight:600,color:T.accent}}>{j?"#"+j.num:"—"}</span> <span style={{fontSize:12}}>{j?.name}</span></td>
                    <td style={{padding:"7px 14px"}}><Chips ids={[jh.lu.P,...jh.lu.B].filter(Boolean)} byId={byId}/></td>
                    <td style={{padding:"7px 14px"}}><span className="n" style={{fontSize:12}}>{jh.oppJammer?"#"+jh.oppJammer:"—"}</span></td>
                    <td style={{padding:"7px 14px",fontSize:11,color:T.muted}}>{jh.oppBlockers?.map(n=>`#${n}`).join(" ")||"—"}</td>
                    <td style={{padding:"7px 14px"}}>{jh.ourPts!=null?<span className="n"><span style={{color:T.green,fontWeight:600}}>{jh.ourPts}</span><span style={{color:T.muted}}>/</span><span style={{color:T.red,fontWeight:600}}>{jh.theirPts}</span></span>:"—"}</td>
                    <td style={{padding:"7px 14px"}}>{jh.ourPts!=null?<NetPill val={net}/>:"—"}</td>
                    <td style={{padding:"7px 14px"}}>{jh.lead?<Tag color={jh.lead==="us"?T.green:T.red} bg={jh.lead==="us"?T.greenBg:T.redBg}>{jh.lead==="us"?"Us":"Them"}</Tag>:"—"}</td>
                  </tr>
                );})}</tbody>
              </table></Card>
            )}
          </div>
        )}
      </div>
    );
  }

  /* ──────────── ROOT ──────────── */
  return(
    <div style={{background:T.bg,minHeight:"100vh",color:T.text}}>
      <style>{css}</style>
      <header style={{background:"#fff",borderBottom:`1px solid ${T.border}`,padding:"0 20px",display:"flex",alignItems:"center",gap:16,height:52,position:"sticky",top:0,zIndex:50}}>
        <span style={{fontWeight:700,fontSize:15,letterSpacing:"-.02em"}}>🛼 Bench Boss</span>
        <nav style={{display:"flex",gap:2}}>{[["game","Game"],["roster","Roster"],["stats","Stats"]].map(([k,l])=><button key={k} onClick={()=>setTab(k)} style={{padding:"5px 14px",borderRadius:8,border:"none",background:tab===k?T.accentBg:"transparent",color:tab===k?T.accent:T.sub,fontWeight:tab===k?600:500,fontSize:13,cursor:"pointer"}}>{l}</button>)}</nav>
        <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:10,fontSize:12}}>
          <span className="n" style={{color:T.muted}}>P{period} · Jam {String(jamNum).padStart(2,"0")}</span>
          <span className="n" style={{fontWeight:600}}>{awayName} {score.away}–{score.home} {homeName}</span>
          {unserved.length>0&&<Tag color={T.red} bg={T.redBg}>{unserved.length} in box</Tag>}
          {(powerJam.home||powerJam.away)&&<Tag color={T.amber} bg={T.amberBg}>⚡ PJ</Tag>}
          <span style={{fontSize:11,color:T.muted}}>TO: {MAX_TO-toHome}/{MAX_TO-toAway}</span>
        </div>
      </header>
      <div style={{padding:"16px 20px",maxWidth:1200,margin:"0 auto"}}>
        {tab==="game"&&<GameTab/>}{tab==="roster"&&<RosterTab/>}{tab==="stats"&&<StatsTab/>}
      </div>

      {penModal&&<div style={{position:"fixed",inset:0,background:"rgba(15,22,35,.5)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}} onClick={()=>setPenModal(null)}><div style={{background:"#fff",borderRadius:14,padding:24,maxWidth:380,width:"90%",boxShadow:"0 20px 60px rgba(0,0,0,.15)"}} onClick={e=>e.stopPropagation()}><div style={{fontWeight:700,fontSize:16,marginBottom:2}}>Add penalty</div><div style={{color:T.muted,fontSize:13,marginBottom:14}}>#{byId[penModal]?.num} {byId[penModal]?.name}</div><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,marginBottom:14}}>{PEN_TYPES.map(t=><button key={t} onClick={()=>addPen(t)} style={{padding:"8px 10px",background:T.bg,border:`1.5px solid ${T.border}`,borderRadius:8,fontSize:12,textAlign:"left",cursor:"pointer",color:T.text}}>{t}</button>)}</div><Btn onClick={()=>setPenModal(null)} style={{width:"100%",textAlign:"center",color:T.muted}}>Cancel</Btn></div></div>}

      {oppPM&&<div style={{position:"fixed",inset:0,background:"rgba(15,22,35,.5)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}} onClick={()=>setOppPM(false)}><div style={{background:"#fff",borderRadius:14,padding:24,width:360,boxShadow:"0 20px 60px rgba(0,0,0,.15)"}} onClick={e=>e.stopPropagation()}><div style={{fontWeight:700,fontSize:16,marginBottom:4}}>Opponent penalty</div><div style={{color:T.muted,fontSize:13,marginBottom:14}}>Jam {jamNum} · P{period}</div><input value={oppPNum} onChange={e=>setOppPNum(e.target.value)} placeholder="Their number (e.g. 42)" style={{width:"100%",padding:"8px 12px",border:`1.5px solid ${T.border}`,borderRadius:8,fontSize:13,color:T.text,marginBottom:10}}/><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,marginBottom:14}}>{PEN_TYPES.map(t=><button key={t} onClick={()=>setOppPType(t)} style={{padding:"8px 10px",background:oppPType===t?T.redBg:T.bg,border:`1.5px solid ${oppPType===t?T.red:T.border}`,borderRadius:8,fontSize:12,fontWeight:500,color:oppPType===t?T.red:T.text,textAlign:"left",cursor:"pointer"}}>{t}</button>)}</div><div style={{display:"flex",gap:8}}><Btn primary onClick={addOppPen} style={{flex:1,textAlign:"center"}}>Add</Btn><Btn onClick={()=>setOppPM(false)} style={{flex:1,textAlign:"center"}}>Cancel</Btn></div></div></div>}
    </div>
  );
}

function LineupRows({lu,byId,packAssign,packNames}){
  return(<div style={{display:"flex",flexDirection:"column",gap:5}}>
    {SLOTS.map(slot=>{const id=getS(lu,slot);const sk=id?byId[id]:null;const pc=id?(packAssign[id]||0):0;return(
      <div key={slot} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 10px",borderRadius:8,background:pc>0?PACK[pc].bg:T.bg,borderLeft:`3px solid ${SL_COLOR[slot]}`}}>
        <span style={{fontSize:9,fontWeight:700,color:SL_COLOR[slot],width:42,flexShrink:0}}>{SL_LABEL[slot].toUpperCase()}</span>
        {pc>0&&<span style={{fontSize:10}}>{PACK[pc].emoji}</span>}
        {sk?<><span className="n" style={{fontSize:12,fontWeight:700,color:SL_COLOR[slot]}}>{sk.num}</span><span style={{fontSize:12}}>{sk.name}</span></>:<span style={{fontSize:11,color:T.muted}}>empty</span>}
      </div>
    );})}
  </div>);
}

function ScoreBlock({name,setName,val,onChange,accent}){
  const[ed,setEd]=useState(false);const col=accent?T.sky:T.text;
  return(<div style={{textAlign:"center"}}>
    {ed?<input autoFocus value={name} onChange={e=>setName(e.target.value)} onBlur={()=>setEd(false)} onKeyDown={e=>e.key==="Enter"&&setEd(false)} style={{background:"transparent",border:"none",borderBottom:`1.5px solid ${T.border}`,color:T.muted,fontSize:12,fontWeight:700,width:80,textAlign:"center",marginBottom:6,padding:"2px 4px"}}/>
    :<div onClick={()=>setEd(true)} style={{fontSize:12,color:T.muted,fontWeight:700,letterSpacing:".06em",marginBottom:6,cursor:"pointer"}}>{name} ✎</div>}
    <div style={{display:"flex",alignItems:"center",gap:8}}>
      <button onClick={()=>onChange(val-1)} style={{width:30,height:30,borderRadius:8,border:`1.5px solid ${T.border}`,background:"#fff",fontSize:18,color:T.muted,cursor:"pointer"}}>−</button>
      <div className="n" style={{fontSize:50,fontWeight:700,color:col,lineHeight:1,minWidth:58,textAlign:"center",letterSpacing:"-.03em"}}>{val}</div>
      <button onClick={()=>onChange(val+1)} style={{width:30,height:30,borderRadius:8,border:"none",background:col,fontSize:18,color:"#fff",cursor:"pointer"}}>+</button>
    </div>
  </div>);
}