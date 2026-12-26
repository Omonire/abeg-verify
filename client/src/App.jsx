import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { animate } from "animejs";

const PROMPT = `Read this medicine pack. Return JSON only with product_name, nafdac_number, manufacturer, strength, pack_size, expiry_date. Copy text exactly; use null when unclear. Never guess.`;
const verdicts = {
  registered:["A matching NAFDAC record was found","ok","The details you submitted match a record in the NAFDAC Greenbook. This confirms that a similar product is listed — it does not prove that your medicine pack or its contents are genuine."],
  not_found:["No matching NAFDAC record was found","warn","We couldn't find a record matching the name or number you entered. Check the spelling and NAFDAC number on the pack, then try again. If it still doesn't match, ask a licensed pharmacist or contact NAFDAC."],
  suspicious:["Some product details do not match","bad","We found a possible registry record, but one or more details are different from what you entered. Please don't rely on this result alone. Ask a licensed pharmacist or contact NAFDAC for help."],
};
const RESULT_STORAGE_KEY = "abeg-verify:last-result";
function showResult(data){
  try { window.sessionStorage.setItem(RESULT_STORAGE_KEY,JSON.stringify(data)); } catch {}
  window.location.assign("/result");
}
async function post(path, body) {
  let response;
  try { response=await fetch(path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}); }
  catch { throw new Error("We no fit connect to Abeg Verify. Check your internet and try again."); }
  let data;
  try { data=await response.json(); } catch { throw new Error("The server send response wey we no fit read. Refresh the page and try again."); }
  if(!response.ok) throw new Error(data.error || `Request failed (HTTP ${response.status}). Please try again.`);
  return data;
}
async function imageData(file) {
  if(!file.type.startsWith("image/")) throw new Error("This file no be image. Choose JPEG, PNG or WebP photo.");
  const bmp=await createImageBitmap(file), scale=Math.min(1,1600/Math.max(bmp.width,bmp.height));
  const canvas=document.createElement("canvas"); canvas.width=Math.round(bmp.width*scale); canvas.height=Math.round(bmp.height*scale);
  canvas.getContext("2d").drawImage(bmp,0,0,canvas.width,canvas.height); bmp.close?.();
  return canvas.toDataURL("image/jpeg",.86);
}
function parseVision(response) {
  const c=response?.message?.content??response?.content??response;
  const s=(typeof c==="string"?c:Array.isArray(c)?c.map(x=>x?.text||"").join(""):"").replace(/^```(?:json)?/i,"").replace(/```$/,"").trim();
  try{return JSON.parse(s);}catch{const a=s.indexOf("{"),b=s.lastIndexOf("}");if(a>=0&&b>a){try{return JSON.parse(s.slice(a,b+1));}catch{}}}
  throw new Error("The photo reader no understand the pack. Abeg, snap am again make medicine name and NAFDAC number clear, or enter the details yourself.");
}
function Brand(){return <a className="brand" href="/"><span className="brand-mark">AV</span><span className="brand-name">abeg<span>verify</span></span></a>}
function Header({check=false}){return <header className="topbar"><Brand/>{check?<a className="nav-cta" href="/">← Go back home</a>:<><nav className="nav-links"><a href="#why">Why Abeg Verify</a><a href="#how">How it works</a></nav><a className="nav-cta" href="/check">Start a check ↗</a></>}</header>}
const heroSlides = [
  {kind:"mint",tag:"LABEL READING",name:"Medicine name",detail:"Read the printed details",stamp:"PACK 01 / 03"},
  {kind:"blue",tag:"REGISTRY CHECK",name:"NAFDAC number",detail:"Compare the registration",stamp:"PACK 02 / 03"},
  {kind:"amber",tag:"CLEAR RESULTS",name:"Product details",detail:"Understand what matches",stamp:"PACK 03 / 03"},
];
function FloatingPack({slide}){
  const packRef=useRef(null);
  useEffect(()=>{
    if(!packRef.current)return;
    const floating=animate(packRef.current,{translateY:[0,-9,0],rotate:[-1,1,-1],duration:4800,ease:"inOutSine",loop:true});
    return ()=>floating.cancel();
  },[]);
  return <div ref={packRef} className="hero-pack-box"><div className="hero-pack-stripe"/><span className="hero-pack-symbol">✳</span><strong>{slide.name}</strong><i/><i/><i/><small>ILLUSTRATIVE PACKAGING</small></div>;
}
function HeroSlideshow(){
  const [active,setActive]=useState(0);
  useEffect(()=>{const timer=window.setInterval(()=>setActive(v=>(v+1)%heroSlides.length),4200);return ()=>window.clearInterval(timer)},[]);
  const slide=heroSlides[active];
  return <div className="hero-visual hero-video" aria-label="Animated medicine-pack information slideshow">
    <div className="hero-video-top"><span>ABEG VERIFY / PRODUCT CHECK</span><span><i/> LIVE PREVIEW</span></div>
    <div className="hero-video-stage"><AnimatePresence mode="wait">
      <motion.div key={slide.kind} className={"hero-pack-scene "+slide.kind} initial={{opacity:0,x:34,scale:.96,filter:"blur(8px)"}} animate={{opacity:1,x:0,scale:1,filter:"blur(0px)"}} exit={{opacity:0,x:-26,scale:.97,filter:"blur(5px)"}} transition={{duration:.65,ease:[.22,1,.36,1]}}>
        <FloatingPack slide={slide}/>
        <div className="hero-pack-copy"><span>{slide.tag}</span><strong>{slide.detail}</strong><small>{slide.stamp}</small></div>
      </motion.div>
    </AnimatePresence><div className="hero-video-orbit orbit-one"/><div className="hero-video-orbit orbit-two"/></div>
    <div className="hero-video-bottom"><span>MEDICINE INFORMATION / MADE CLEAR</span><div className="hero-slide-dots">{heroSlides.map((s,i)=><button key={s.kind} aria-label={"Show slide "+(i+1)} className={active===i?"active":""} onClick={()=>setActive(i)}/>)}</div><span>0{active+1} / 03</span></div>
  </div>;
}
function Landing(){return <div className="site-shell"><Header/><main>
<motion.section className="hero" initial={{opacity:0,y:22}} animate={{opacity:1,y:0}} transition={{duration:.65,ease:[.22,1,.36,1]}}><div className="hero-copy"><div className="eyebrow"><i/> MAKE MEDICINE DETAILS CLEAR</div><h1>Before you take am,<br/><span>check am.</span></h1><p className="hero-description">Abeg, check the details wey dey your medicine pack against Nigeria NAFDAC Greenbook. Snap the pack or enter the details yourself.</p><div className="hero-actions"><a className="button-primary" href="/check">Abeg, check am ↗</a><a className="button-secondary" href="#how">See how e dey work ↓</a></div><div className="hero-footnote">Na registry lookup be this — e no prove say the medicine pack na original.</div></div><HeroSlideshow/><div className="hero-bottom"><span>01 / CHECK BEFORE YOU TRUST</span><span>SCROLL TO EXPLORE ↓</span></div></motion.section>
<section className="trust-strip"><span>WE USE PUBLIC REGISTRY INFORMATION</span><strong>◉ NAFDAC GREENBOOK</strong><span>Clear information · Easy check · No guesswork</span></section>
<motion.section className="section-block" id="why" initial={{opacity:0,y:28}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.15}} transition={{duration:.55,ease:"easeOut"}}><div className="section-kicker">01 — WHY ABEG VERIFY</div><div className="section-heading-row"><h2>Make every check clear.</h2><p>Abeg Verify help you read wetin dey on medicine pack and compare am with public registry. We go also explain wetin each result mean — and wetin e no fit prove.</p></div><div className="feature-grid"><article className="feature-card"><span>01</span><div className="feature-icon">⌕</div><h3>Read the pack</h3><p>Use clear photo, or type the medicine name or NAFDAC number yourself.</p><small>PHOTO OR MANUAL ENTRY ↗</small></article><article className="feature-card"><span>02</span><div className="feature-icon">◎</div><h3>Compare the record</h3><p>We go compare the details wey you enter with NAFDAC Greenbook.</p><small>PUBLIC REGISTRY LOOKUP ↗</small></article><article className="feature-card"><span>03</span><div className="feature-icon">⌁</div><h3>Understand wetin we find</h3><p>See wetin match, wetin no match, and wetin need another check.</p><small>EXPLAINED RESULTS ↗</small></article></div></motion.section>
<motion.section className="how-section" id="how" initial={{opacity:0,y:28}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.15}} transition={{duration:.55,ease:"easeOut"}}><div className="section-kicker">02 — HOW E DEY WORK</div><div className="how-layout"><div><h2>We go guide you.<br/><span>One step at a time.</span></h2><p>The checking page get im own space, so you fit focus on the medicine details without distraction.</p><a className="text-link" href="/check">Open the checker ↗</a></div><div className="steps-list"><article className="step"><span>01</span><div><h3>Upload clear photo</h3><p>Snap the medicine name and NAFDAC number, or type the details.</p></div></article><article className="step"><span>02</span><div><h3>Check wetin we read</h3><p>Correct any mistake wey the photo reader make before you continue.</p></div></article><article className="step"><span>03</span><div><h3>Compare with registry</h3><p>Check wetin match, wetin different, and wetin the result no fit confirm.</p></div></article></div></div></motion.section>
<motion.section className="landing-cta" initial={{opacity:0,y:24}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.2}} transition={{duration:.5,ease:"easeOut"}}><div><div className="section-kicker">03 — YOU FIT START NOW</div><h2>Start with wetin dey<br/>the medicine pack.</h2><p>Use photo or type NAFDAC number to start.</p></div><a className="button-primary" href="/check">Abeg, check medicine ↗</a></motion.section></main><footer className="site-footer"><Brand/><span>Make medicine information clear for Nigeria.</span><a href="/check">Start a check ↑</a><small>NAFDAC Greenbook lookup · No be medical advice.</small></footer></div>}
function CheckPage(){
 const ref=useRef(null); const [mode,setMode]=useState("photo"),[file,setFile]=useState(null),[preview,setPreview]=useState(""),[query,setQuery]=useState(""),[label,setLabel]=useState(null),[result,setResult]=useState(null),[error,setError]=useState(""),[stage,setStage]=useState("upload"),[busy,setBusy]=useState(false);
 const fields=[["Product name","product_name"],["NAFDAC number","nafdac_number"],["Manufacturer","manufacturer"],["Strength","strength"],["Pack size","pack_size"],["Expiry date","expiry_date"]];
 function reset(){setFile(null);setPreview("");setQuery("");setLabel(null);setError("");setStage("upload");if(ref.current)ref.current.value=""}
 async function pick(e){const f=e.target.files?.[0];if(!f)return;setError("");try{setPreview(await imageData(f));setFile(f);setStage("upload");setLabel(null)}catch(err){setError(err.message)}}
 async function read(){if(!preview||busy)return;setBusy(true);setError("");try{const cr=await fetch("/api/vision/provider");if(!cr.ok)throw new Error("We no fit check the photo-reading service. Refresh and try again.");const cfg=await cr.json();let raw;if(cfg.provider==="grok"||cfg.provider==="claude"){raw=(await post("/api/extract",{image:preview})).label}else{if(!window.puter?.ai?.chat)throw new Error("The photo-reading service no load. Check your internet, refresh, or enter the details yourself.");raw=parseVision(await window.puter.ai.chat(PROMPT,file,{model:"gpt-4o-mini"}))}const clean=Object.fromEntries(Object.entries(raw||{}).map(([k,v])=>[k,v==null?"":String(v)]));if(!clean.nafdac_number?.trim()&&!clean.product_name?.trim())throw new Error("Could not read a NAFDAC number or medicine name. Retake the photo with the front label in focus, or switch to manual search and enter the details.");setLabel(clean);setStage("review")}catch(e){setError(e.message||"We no fit read the photo. Snap am again or enter the details yourself.")}finally{setBusy(false)}}
 async function checkLabel(){if(!label||busy)return;if(!label.nafdac_number?.trim()&&!label.product_name?.trim()){setError("A NAFDAC number or medicine name is required. Add at least one before continuing.");return}setBusy(true);setError("");try{showResult(await post("/api/verify",{label}))}catch(e){setError(e.message)}finally{setBusy(false)}}
 async function manual(e){e.preventDefault();if(!query.trim()){setError("Enter NAFDAC number or medicine name. For example, type the number beside “NAFDAC Reg. No.” for the pack.");return}setBusy(true);setError("");try{showResult(await post("/api/verify",{query:query.trim()}))}catch(e){setError(e.message)}finally{setBusy(false)}}
 const verdict=result?verdicts[result.verdict]||verdicts.suspicious:null;
 return <div className="site-shell check-shell"><Header check/><main className="check-main"><motion.div className="check-heading" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.45,ease:"easeOut"}}><div className="section-kicker">ABEG VERIFY / CHECK MEDICINE</div><h1>Abeg, make we check<br/><span>the details.</span></h1><p>Upload clear photo, review what we read, then compare it with the NAFDAC Greenbook.</p></motion.div>
 <motion.div className="progress-track" layout transition={{type:"spring",stiffness:260,damping:28}}>{["Upload","Review","Result"].map((v,i)=><div key={v} className={"progress-step "+(["upload","review"].indexOf(stage)>=i?"current":"")}><span>0{i+1}</span>{v}</div>)}</motion.div>
 <motion.div className="check-workspace" layout transition={{duration:.35,ease:"easeOut"}}><motion.section className="card check-card" layout initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.3,ease:"easeOut"}}><div className="card-heading"><div><span className="section-kicker">STEP 0{stage==="upload"?1:2}</span><h2>{stage==="upload"?"Add medicine details":"Check the details"}</h2></div><span className="step-tag">{stage.toUpperCase()}</span></div>
 {stage==="upload"&&<><div className="mode-switch"><button className={mode==="photo"?"selected":""} onClick={()=>{setMode("photo");setError("")}}>▧ &nbsp;Upload photo</button><button className={mode==="manual"?"selected":""} onClick={()=>{setMode("manual");setError("")}}>⌕ &nbsp;Enter details</button></div>{mode==="photo"?<><p className="lede">Snap the front of the pack. Make the medicine name and NAFDAC number show well, with enough light and no blur.</p><button className={"upload-zone "+(preview?"has-preview":"")} onClick={()=>ref.current?.click()} disabled={busy}>{preview?<><img src={preview} alt="Selected medicine pack"/><span className="change-photo">Choose another photo</span></>:<span className="upload-empty"><span className="upload-symbol">＋</span><strong>Choose photo or snap one now</strong><small>JPEG, PNG or WebP · Clear photo with good light dey work best</small></span>}</button><input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={pick} hidden/><div className="photo-tips"><span>✓ Front label dey show</span><span>✓ No glare or blur</span><span>✓ NAFDAC number dey inside</span></div><button className="primary wide" onClick={read} disabled={!preview||busy}>{busy?"We dey read the pack…":"Read the medicine details →"}</button></>:<form className="manual-form" onSubmit={manual}><p className="lede">Enter the NAFDAC number or medicine name exactly as e dey for the pack.</p><label htmlFor="manual-query">NAFDAC number or medicine name</label><input id="manual-query" value={query} onChange={e=>setQuery(e.target.value)} placeholder="e.g. B4-4561 or product name" disabled={busy}/><small>You go see the number beside “NAFDAC Reg. No.” for the pack.</small><button className="primary wide" disabled={busy}>{busy?"We dey search…":"Search the registry →"}</button></form>}</>}
 {stage==="review"&&<><p className="lede">Photo reading fit make mistake. Check these details and correct anything wey no correct before you search.</p><div className="review-fields">{fields.map(([name,key])=><label key={key}><span>{name}{["product_name","nafdac_number"].includes(key)&&<i> · one required</i>}</span><input value={label?.[key]||""} onChange={e=>setLabel(old=>({...old,[key]:e.target.value}))} placeholder="We no read am from photo"/></label>)}</div><div className="review-actions"><button className="ghost" onClick={()=>{setStage("upload");setError("")}}>← Snap another photo</button><button className="primary" onClick={checkLabel} disabled={busy}>{busy?"We dey check registry…":"Confirm and check →"}</button></div></>}
 
 {error&&<div className="error-panel" role="alert"><strong>We no fit finish this step.</strong><p>{error}</p><button onClick={()=>setError("")}>Close</button></div>}
 <p className="privacy-note">We use your photo only to read the details you provide for this check. A registry match cannot confirm that the physical pack or its contents are genuine.</p></motion.section>
 <aside className="side-column"><section className="card side-card"><span className="section-kicker">WETIN GO HAPPEN NEXT</span>{[["01","Read","We go read the words wey dey on the pack."],["02","Review","You go correct any mistake wey we make."],["03","Compare","We go use the details you confirm to look for a matching NAFDAC record."]].map(([n,t,d])=><div className="side-step" key={n}><b>{n}</b><div><strong>{t}</strong><p>{d}</p></div></div>)}</section><section className="safety-note"><span>ⓘ</span><div><strong>Important safety information</strong><p>A registry match does not prove that a medicine pack is genuine. Fake products can copy real registration numbers. If the packaging, seller or medicine worries you, do not rely on this online check — ask a licensed pharmacist or contact NAFDAC.</p></div></section></aside></motion.div><div className="check-bottom"><a href="/">← Go back to Abeg Verify</a><span>NAFDAC Greenbook lookup · Not medical advice</span></div></main><footer className="site-footer"><Brand/><span>Make medicine information clear for Nigeria.</span><small>If you get medicine concern, talk to qualified pharmacist or NAFDAC.</small></footer></div>
}

function ResultPage(){
 const [result]=useState(()=>{try{return JSON.parse(window.sessionStorage.getItem(RESULT_STORAGE_KEY)||"null")}catch{return null}});
 const verdict=result?(verdicts[result.verdict]||verdicts.suspicious):null;
 function startAgain(){try{window.sessionStorage.removeItem(RESULT_STORAGE_KEY)}catch{}window.location.assign("/check")}
 if(!result)return <div className="site-shell check-shell"><Header check/><main className="result-main"><section className="card result-empty"><h1>No result to show yet</h1><p>Start a medicine check first. Your result will appear here after we compare the details with the NAFDAC Greenbook.</p><a className="button-primary" href="/check">Start a check ↗</a></section></main></div>;
 const product=result.product||{};
 const details=[["Product",product.name],["NAFDAC number",product.nafdac_number],["Manufacturer",product.manufacturer],["Registry status",product.status],["Strength",product.strength],["Pack size",product.pack_size]];
 return <div className="site-shell check-shell"><Header check/><main className="result-main">
  <motion.div className="result-heading" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.4}}><div className="section-kicker">ABEG VERIFY / CHECK RESULT</div><h1>Your check <span>result.</span></h1><p>Here is what we found when we compared the details you submitted with the NAFDAC Greenbook.</p></motion.div>
  <motion.section className={"card result-page-card tone-"+verdict[1]} initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.45,ease:"easeOut"}}>
   <span className={"verdict-pill "+verdict[1]}>{verdict[0]}</span>
   <p className="result-explanation">{verdict[2]}</p>
   <div className="result-divider"/>
   <h2>Registry information</h2>
   {(result.reasons||[]).length>0&&<ul className="reason-list">{result.reasons.map((reason,i)=><li key={i}>{reason}</li>)}</ul>}
   {result.product?<dl className="result-details">{details.filter(([,v])=>v!==null&&v!==undefined&&String(v).trim()!=="").map(([k,v])=><div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl>:<p className="no-record-note">No product details were returned from the registry for this search.</p>}
  </motion.section>
  <section className="result-safety"><span>ⓘ</span><div><strong>Important: a registry match is not proof of authenticity.</strong><p>A fake medicine can copy the registration number of a genuine product. This check only compares information with a public registry; it cannot inspect the medicine inside the pack or confirm how it was stored. If you have any concern, speak with a licensed pharmacist or contact NAFDAC.</p></div></section>
  <div className="result-actions"><button className="ghost" onClick={()=>window.location.assign("/check")}>← Back to checker</button><button className="primary" onClick={startAgain}>Check another medicine ↗</button></div>
  <p className="result-footnote">NAFDAC Greenbook lookup · This is not medical advice.</p>
 </main><footer className="site-footer"><Brand/><span>Make medicine information clear for Nigeria.</span><small>If you have a medicine concern, speak with a qualified pharmacist or contact NAFDAC.</small></footer></div>;
}

export default function App(){const path=window.location.pathname.replace(/\/$/,"");return <AnimatePresence mode="wait"><motion.div key={path} initial={{opacity:0}} animate={{opacity:1}} transition={{duration:.25}}>{path==="/check"?<CheckPage/>:path==="/result"?<ResultPage/>:<Landing/>}</motion.div></AnimatePresence>;}
