import { CITIES, cityRef, type PlaceRef } from './airports';
import { addDays, fmtShort } from './dates';
import { CABINS, type Cabin, type TripQuery } from './demo';

export type FlightStep = 'destination'|'origin'|'tripType'|'departure'|'return'|'travellers'|'cabin';
export type FlightDraft = {
  kind: 'flight'|'trip'; from?:PlaceRef; to?:PlaceRef; tripType?:'one-way'|'return';
  date?:string; returnDate?:string; adults?:number; children?:number; cabin:Cabin; cabinConfirmed?:boolean;
  duration?:number; error?:string; prompt?:string; onward?:TripQuery['onward'];
  awaiting?:FlightStep;
  stayRequest?:string;
};
const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen'];
const normalize=(text:string)=>text.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen)\b/gi,w=>String(words.indexOf(w.toLowerCase())));
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
/** Resolve entities in mention order, not in catalog order. */
export function flightPlace(text:string,exclude?:string):PlaceRef|undefined {
  const mentions:{index:number;length:number;ref:PlaceRef}[]=[];
  for(const c of CITIES) {
    if(c.code===exclude)continue;
    const aliases=[{name:c.city,ref:cityRef(c)},{name:c.code,ref:cityRef(c)},...c.airports.flatMap(a=>[
      {name:a.code,ref:{code:a.code,cityCode:c.code,kind:'airport' as const,label:`${a.name} - ${a.code}`}},
      {name:a.name,ref:{code:a.code,cityCode:c.code,kind:'airport' as const,label:`${a.name} - ${a.code}`}}
    ])];
    for(const {name,ref} of aliases){const match=new RegExp(`\\b${escape(name)}\\b`,'i').exec(text);if(match)mentions.push({index:match.index,length:name.length,ref});}
  }
  return mentions.sort((a,b)=>a.index-b.index||b.length-a.length)[0]?.ref;
}
const place=flightPlace;

function valid(date:string):boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(`${date}T12:00:00Z`).toISOString().slice(0,10)===date;
}
export function flightQuestion(s:FlightDraft,requireCabin=false):{step:FlightStep;text:string}|null {
  if(!s.from)return {step:'origin',text:s.error??'Where would you like to fly from?'};
  if(!s.to||s.from.cityCode===s.to.cityCode)return {step:'destination',text:s.error??'Where would you like to go?'};
  if(!s.tripType)return {step:'tripType',text:'Is this a one-way or a return trip?'};
  if(!s.date)return {step:'departure',text:s.error??'When would you like to depart?'};
  if(s.tripType==='return'&&!s.returnDate)return {step:'return',text:s.error??'When would you like to return?'};
  if(s.onward&&s.date&&s.onward.date<=s.date)return {step:'departure',text:'Your first flight must depart before the onward flight. When would you like to depart?'};
  if(!s.adults)return {step:'travellers',text:s.error??'How many adults and children are travelling?'};
  if(requireCabin&&!s.cabinConfirmed)return {step:'cabin',text:'Which cabin would you prefer?'};
  return s.error?{step:'departure',text:s.error}:null;
}
export function conversationFlightQuestion(s: FlightDraft): ReturnType<typeof flightQuestion> {
  if (!s.to) return { step: 'destination', text: 'Where would you like to fly?' };
  if (s.awaiting === 'return' && !s.returnDate) return { step: 'return', text: s.error ?? 'What’s your new return date?' };
  if (!s.date) return { step: 'departure', text: s.error ?? `When would you like to fly to ${s.to.label.split(' - ')[0]}?` };
  if (!s.adults) return { step: 'travellers', text: s.error ?? 'How many adults and children are travelling?' };
  return flightQuestion(s);
}
export function flightDraftFromQuery(q:TripQuery):FlightDraft {
  return {kind:q.kind==='trip'?'trip':'flight',from:q.from,to:q.to,tripType:q.tripType,date:q.date,returnDate:q.returnDate,adults:q.adults,children:q.children,cabin:q.cabin,cabinConfirmed:true,onward:q.onward};
}
export function completedFlight(s:FlightDraft):TripQuery|null {
  if(flightQuestion(s))return null;
  return {kind:s.kind,from:s.from!,to:s.to!,tripType:s.tripType!,date:s.date!,returnDate:s.tripType==='return'?s.returnDate:undefined,adults:s.adults!,children:s.children??0,cabin:s.cabin,onward:s.onward};
}

type Mention={date:string;index:number;end:number};
export function datesIn(text:string,today:string):Mention[] {
  const pattern=/\b\d{4}-\d{2}-\d{2}\b|\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+(\d{4}))?\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b|\b(?:the )?day after tomorrow\b|\btomorrow\b|\btoday\b|\bin (\d+) (days?|weeks?)\b(?!\s*(?:later|earlier|after|before)\b)|\b(?:(next|this)\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi;
  return [...text.matchAll(pattern)].map(m=>{
    let date='';
    if(/^\d{4}-/.test(m[0]))date=m[0];
    else if(m[1]||m[4]) {
      const day=Number(m[1]??m[5]);const month=months.indexOf((m[2]??m[4]).toLowerCase().slice(0,3))+1;
      const yearGiven=m[3]??m[6];let year=Number(yearGiven??today.slice(0,4));
      const iso=()=>`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      if(!yearGiven&&iso()<today)year++;
      date=iso();
    } else if(/day after tomorrow/i.test(m[0]))date=addDays(today,2);
    else if(/tomorrow/i.test(m[0]))date=addDays(today,1);
    else if(/today/i.test(m[0]))date=today;
    else if(m[7])date=addDays(today,Number(m[7])*(m[8].toLowerCase().startsWith('week')?7:1));
    else if(m[10]) {
      const day=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(m[10].toLowerCase());
      const now=new Date(`${today}T12:00:00Z`).getUTCDay();let delta=(day-now+7)%7;
      if(!delta&&m[9]?.toLowerCase()==='next')delta=7;
      date=addDays(today,delta);
    }
    return {date,index:m.index!,end:m.index!+m[0].length};
  });
}
/** Only explicit facts are collected; unknown dates, origins and head counts stay unknown. */
export function collectFlightIntake(input:string,today:string,previous?:FlightDraft,inferReturnForTrip=true):FlightDraft {
  const s:FlightDraft={kind:'flight',cabin:'Economy',...previous,error:undefined,prompt:[previous?.prompt,input].filter(Boolean).join(' ')};
  const oldStep=previous?.awaiting ?? (previous?flightQuestion({...previous,error:undefined},true)?.step:undefined);
  s.awaiting=undefined;
  let text=normalize(input).replace(/\b(\d{1,2})(?:st|nd|rd|th)?\s*[–-]\s*(\d{1,2})(?:st|nd|rd|th)?\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)(?:\s+(\d{4}))?/gi,(_,a,b,m,y)=>`${a} ${m}${y?' '+y:''} to ${b} ${m}${y?' '+y:''}`);
  // Origin/destination labels take priority over the currently awaited answer.
  const route=text.match(/(?:\bfrom\s+|^\s*)(.+?)\s+(?:to|→|->)\s+(.+?)(?=\s+(?:on|depart|return|for)\b|$)/i);
  const routeFrom=route?place(route[1]):undefined;
  const routeTo=route?place(route[2],routeFrom?.cityCode):undefined;
  if(routeFrom&&routeTo){s.from=routeFrom;s.to=routeTo;}
  const fromPart=text.match(/\bdeparture airport to\s+(.+)$/i)?.[1] ?? text.match(/\bfrom\s+(.+?)(?=\s+(?:to|on|depart|return|for|in)\b|[,.;]|$)/i)?.[1];
  const toPart=text.match(/\b(?:to|destination(?: to)?|visit|go(?:ing)? to|fly to|flying to)\s+(.+?)(?=\s+(?:from|on|depart|return|for|in)\b|[,.;]|$)/i)?.[1];
  if(fromPart){const p=place(fromPart);if(p)s.from=p;}
  if(toPart){const p=place(toPart,s.from?.cityCode);if(p)s.to=p;}
  if(!s.to&&oldStep!=='origin')s.to=place(text,s.from?.cityCode);
  if(previous?.to&&!s.from&&!fromPart&&!toPart&&!routeFrom){const p=place(text,previous.to.cityCode);if(p)s.from=p;}
  if(oldStep==='origin'&&!fromPart&&!toPart&&!routeFrom){const p=place(text);if(p)s.from=p;}
  if(oldStep==='destination'&&!routeTo&&!fromPart){const p=place(toPart??text,s.from?.cityCode);if(p)s.to=p;}
  if((!previous&&/\b(?:trip)\b/i.test(text)&&!/return trip|round trip/i.test(text))||/\b(?:hotels?|stays?|accommodation|holiday|vacation)\b/i.test(text))s.kind='trip';
  if(/\b(?:(?:one|1)[ -]?way|no return|not returning)\b/i.test(text)){s.tripType='one-way';s.returnDate=undefined;}
  else if(/\b(?:return(?:ing)?|round[ -]?trip|back(?: on)?)\b/i.test(text)||(inferReturnForTrip&&s.kind==='trip'))s.tripType='return';
  const cabin=CABINS.slice().reverse().find(c=>new RegExp(`\\b${c.toLowerCase()}\\b`).test(text.toLowerCase()));if(cabin){s.cabin=cabin;s.cabinConfirmed=true;}
  const adults=text.match(/\b(\d+)\s*(?:adults?|people|passengers?|tickets?|persons?|travell?ers?|of us)\b/i);
  const bare=text.trim().match(/^(?:for\s+)?(\d+)[.!]?$/);
  if(adults||(bare&&oldStep==='travellers')){
    const count=Number(adults?.[1]??bare?.[1]);
    s.adults=count>=1&&count<=9?count:undefined;
    if(!s.adults)s.error='How many adults are travelling? I can search for 1–9 adults.';
  }else if(/\b(?:couple|my partner|my wife|my husband)\b/i.test(text))s.adults=2;
  else if(oldStep==='travellers'&&/\b(?:just me|solo|myself)\b/i.test(text))s.adults=1;
  const kids=text.match(/\b(\d+)\s*(?:children|child|kids?)\b/i);if(kids){s.children=Number(kids[1]);if(s.children>8){s.children=undefined;s.adults=undefined;s.error='I can search for up to 8 children. How many children are travelling?';}}
  const duration=text.match(/\b(?:for\s+)?(\d+)\s*(?:[ -]day(?: trip)?|days?|nights?)\b/i);
  if(duration&&!/\b(?:later|earlier|after|before)\b/i.test(text)&&Number(duration[1])>=1&&Number(duration[1])<=365){s.duration=Number(duration[1]);if(!s.tripType)s.tripType='return';}
  const mentions=datesIn(text,today);
  let departureChanged=false,returnChanged=false;
  const explicitReturn=/\b(?:return(?:ing)?|back|homebound|inbound)\b/i.test(text);
  const explicitDeparture=/\b(?:depart(?:ure|ing)?|outbound|leave|leaving)\b/i.test(text);
  function assign(date:string,target:'departure'|'return') {
    const okay=valid(date)&&date>=today;
    if(target==='departure') {s.date=okay?date:undefined;departureChanged=true;}
    else {s.returnDate=okay?date:undefined;s.tripType='return';returnChanged=true;}
    if(!okay)s.error=`Please give a valid ${target==='return'?'return':'departure'} date today or later, for example 20 January.`;
  }
  mentions.forEach((mention,i)=>{
    const prefix=text.slice(i?mentions[i-1].end:0,mention.index);
    const markedReturn=/\b(?:return(?:ing)?|back|homebound|inbound)\b/i.test(prefix.replace(/\breturn\s+(?:flights?|trip)\b/gi,''));
    const markedDeparture=/\b(?:depart(?:ure|ing)?|outbound|leave|leaving)\b/i.test(prefix);
    let target:'departure'|'return'=markedReturn&&!(i===0&&mentions.length>1&&!/return(?:ing)?\s+(?:on|to|\d)/i.test(prefix))?'return':markedDeparture?'departure':i>0?'return':oldStep==='return'?'return':'departure';
    let date=mention.date;
    // A yearless January return can follow a December departure, never silently add a year within the same month.
    if(target==='return'&&s.date&&date<s.date&&!/\b\d{4}\b/.test(text.slice(mention.index,mention.end))&&Number(date.slice(5,7))<Number(s.date.slice(5,7)))date=`${Number(s.date.slice(0,4))+1}${date.slice(4)}`;
    assign(date,target);
  });
  const relative=text.match(/\b(\d+)\s*(days?|weeks?)\s*(later|earlier|after|before)\b/i);
  if(relative){
    const target=explicitReturn||oldStep==='return'?'return':'departure';
    const base=target==='return'?(departureChanged?s.date:s.returnDate??s.date):s.date;
    if(base)assign(addDays(base,Number(relative[1])*(relative[2].toLowerCase().startsWith('week')?7:1)*(/earlier|before/i.test(relative[3])?-1:1)),target);
    else s.error='Which date should I use as the starting point? You can say “depart on 20 January”.';
  }
  if(previous&&!mentions.length&&!relative&&/\b(change|edit|update|move)\b/i.test(text)&&!/airport/i.test(text)) {
    if(explicitDeparture||(!explicitReturn&&/\bdates?\b/i.test(text)))s.date=undefined;
    if(explicitReturn||/\bdates\b/i.test(text)){s.returnDate=undefined;s.duration=undefined;s.tripType='return';s.awaiting=explicitReturn?'return':undefined;}
  }
  if(s.date&&s.duration&&(departureChanged||duration)&&!returnChanged&&!s.returnDate&&s.tripType!=='one-way')s.returnDate=addDays(s.date,s.duration);
  if(s.tripType==='return'&&s.date&&s.returnDate&&s.returnDate<=s.date){s.returnDate=undefined;s.error=`Your return needs to be after ${fmtShort(s.date)}. When would you like to return?`;}
  if(s.from&&s.to&&s.from.cityCode===s.to.cityCode){s.from=undefined;s.error='Your departure and destination need to be different. Where are you flying from?';}
  if(s.tripType==='one-way')s.returnDate=undefined;
  return s;
}
export function isFlightAmendment(text:string):boolean {
  return /\b(?:tickets?|from|destination|depart(?:ure|ing)?|outbound|return(?:ing)?|homebound|inbound|leaving|later|earlier|one[ -]?way|round[ -]?trip|tomorrow|today|next (?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:premium )?economy|business|first class)\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}|\b(?:\d+|one|two|three|four|five|six|seven|eight|nine)\s+(?:adults?|children|kids?|passengers?|people)\b|\bchange.*\b(?:from|destination|dates?)\b/i.test(text);
}
