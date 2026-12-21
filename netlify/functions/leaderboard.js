const origin = "http://89.168.31.30";
const headers = {"content-type":"application/json; charset=utf-8","cache-control":"no-store, max-age=0"};
const monthLabel = date => new Intl.DateTimeFormat("en-US",{timeZone:"Europe/Athens",year:"numeric",month:"long"}).format(date);

// The site only accepts known app names and Discord message IDs. Links are
// constructed by the client from the local directory and the earnings channel.
const catalog=new Set(["Freecash","TerraMine","SimCash","Money SMS","Bytelixir","CashInStyle","EarnApp","Honeygain","AttaPoll","Freedom24","Bitget","EarnLab Games","EarnBitMoon","TimeBucks","Surveyeah","Earnably","TapNoon","RedMonkey","SplitDrop","Idle-Empire","Gemsloot","EarnLab","LuckyWatch.pro","Pi Network","Grass","Ember","PacketStream","TraffMonetizer","UpRock","Slice","Earn.fm","LoadTeam","Wipter","StreamRecorder.io","BrightVPN","Revolut","Payeer","Bixberry","PawnsApp","Trading 212","SerpClix","Tiltrips","YapCash","Atlas Earth","Ratemate","Trees App","Shark Earnings","Other"]);
const validCents=n=>Number.isSafeInteger(n)&&n>=0;
function breakdown(apps,amount){
  if(!Array.isArray(apps)||!apps.length||apps.length>catalog.size)return null;
  let subtotal=0;
  const safe=[];
  for(const g of apps){
    if(!g||!validCents(g.cents)||!Array.isArray(g.payments)||!g.payments.length||g.payments.length>10000)return null;
    const payments=[];
    for(const p of g.payments){
      if(!p||!validCents(p.cents)||!['EUR','USD'].includes(p.currency)||
         !Number.isInteger(p.day)||p.day<1||p.day>31||typeof p.message!=='string'||!/^\d{17,20}$/.test(p.message))return null;
      payments.push({day:p.day,currency:p.currency,cents:p.cents,message:p.message,image:p.image===true});
    }
    safe.push({name:catalog.has(g.name)?g.name:'Other',cents:g.cents,payments});
    subtotal+=g.cents;
  }
  return subtotal===Math.round(amount*100)?safe:null;
}

function publicBoard(input,source) {
  if (!input || input.month !== monthLabel(new Date()) ||
      !Number.isFinite(Date.parse(input.last_updated)) || Date.parse(input.last_updated)>Date.now()+60000 ||
      !Array.isArray(input.top10) || !Number.isFinite(input.total_earnings) || input.total_earnings<0) return null;
  const top10 = input.top10.slice(0,10).map(({user,amount,apps})=>{
    const row={user:String(user||"Member").slice(0,64),amount};
    if(input.version===4 && source==="discord" && Number.isFinite(amount)){
      const details=breakdown(apps,amount);
      if(details)row.apps=details;
    }
    return row;
  });
  if (top10.some(x=>!Number.isFinite(x.amount)||x.amount<0)) return null;
  top10.sort((a,b)=>b.amount-a.amount);
  const rate=Number(input.fx?.eur_to_usd);
  return {source,version:source==="discord" && input.version===4 && top10.every(row=>row.apps)?4:3,month:input.month,currency:"USD",fx:{eur_to_usd:rate>0?rate:1.12},
    last_updated:input.last_updated,total_earnings:input.total_earnings,top10,timeline:[]};
}
async function readFile(file,source){
  try{
    const r=await fetch(origin+"/"+file+"?ts="+Date.now(),{
      headers:{accept:"application/json"},signal:AbortSignal.timeout(3800),redirect:"error",cache:"no-store"});
    if(!r.ok)return null;
    return publicBoard(await r.json(),source);
  }catch{return null}
}
export default async function leaderboard(){
  const [fresh,legacy]=await Promise.all([readFile("oih-board.json","discord"),readFile("leaderboard.json","legacy")]);
  let snapshot;
  try {snapshot=publicBoard(JSON.parse(process.env.OIH_VERIFIED_BOARD||"null"),"snapshot")} catch {}
  // A verified, time-stamped snapshot is only used when the old bot is empty.
  // A rescan from the new worker is authoritative, even after a deletion.
  const board=fresh || (legacy?.top10.length ? legacy : snapshot || legacy);
  return new Response(JSON.stringify(board||{error:"No current leaderboard available"}),{status:board?200:503,headers});
}