const origin = "http://89.168.31.30";
const headers = {"content-type":"application/json; charset=utf-8","cache-control":"no-store, max-age=0"};
const monthLabel = date => new Intl.DateTimeFormat("en-US",{timeZone:"Europe/Athens",year:"numeric",month:"long"}).format(date);

function publicBoard(input,source) {
  if (!input || input.month !== monthLabel(new Date()) ||
      !Number.isFinite(Date.parse(input.last_updated)) || Date.parse(input.last_updated)>Date.now()+60000 ||
      !Array.isArray(input.top10) || !Number.isFinite(input.total_earnings) || input.total_earnings<0) return null;
  const top10 = input.top10.slice(0,10).map(({user,amount})=>({user:String(user||"Member").slice(0,64),amount}));
  if (top10.some(x=>!Number.isFinite(x.amount)||x.amount<0)) return null;
  top10.sort((a,b)=>b.amount-a.amount);
  const rate=Number(input.fx?.eur_to_usd);
  return {source,month:input.month,currency:"USD",fx:{eur_to_usd:rate>0?rate:1.12},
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