import { CITIES, cityRef, type PlaceRef } from './airports';
import { addDays, nightsBetween } from './dates';
import type { TripQuery } from './demo';
export type StayStep='destination'|'dates'|'guests'|'rooms'|'budget';
export type StayIntake={to?:PlaceRef;date?:string;end?:string;nights?:number;adults?:number;children?:number;rooms?:number;request?:string;budget?:string};
const validDate=(value:string,today:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value&&value>=today;
export function stayQuestion(s:StayIntake,requireBudget=false):{step:StayStep;text:string}|null {
 if(!s.to)return {step:'destination',text:'Which city would you like to stay in?'};
 if(!s.date)return {step:'dates',text:s.nights?`What is your check-in date in ${s.to.label.split(' - ')[0]}?`:`When would you like to stay in ${s.to.label.split(' - ')[0]}? Choose check-in and check-out dates, or a check-in date and number of nights.`};
 if(!s.end)return {step:'dates',text:'When would you like to check out, or how many nights would you like to stay?'};
 if(!s.adults)return {step:'guests',text:'How many guests are travelling?'};
 if(!s.rooms)return {step:'rooms',text:'How many rooms would you like?'};
 if(requireBudget&&!s.budget)return {step:'budget',text:'What is your preferred budget per night, for all rooms?'};
 return null;
}
export function collectStayIntake(text:string,today:string,previous:StayIntake={},flight?:TripQuery):StayIntake {
 const s={...previous,request:[previous.request,text].filter(Boolean).join(' ')};
 const normalized=text.replace(/\b(one|two|three|four|five|six|seven|eight|nine)\b/gi,w=>String(['one','two','three','four','five','six','seven','eight','nine'].indexOf(w.toLowerCase())+1));
 const city=CITIES.find(c=>new RegExp(`\\b${c.city}\\b`,'i').test(text)||new RegExp(`\\b${c.code}\\b`,'i').test(text));
 if(city)s.to=cityRef(city);else if(!s.to&&flight)s.to=flight.onward?.to??flight.to;
 if(!s.adults&&flight){s.adults=flight.adults;s.children=flight.children;}
 const iso=normalized.match(/\b\d{4}-\d{2}-\d{2}\b/g)??[];
 const named=[...normalized.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+(\d{4}))?\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/gi)].map(m=>{
  const day=Number(m[1]??m[5]);const month=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf((m[2]??m[4]).toLowerCase())+1;
  const explicitYear=m[3]??m[6];let year=Number(explicitYear??today.slice(0,4));
  const date=()=>`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  if(!explicitYear&&date()<today)year++;
  return date();
 });
 const dates=iso.length?iso:named;
 if(/\btomorrow\b/i.test(text)&&!dates.length)dates.push(addDays(today,1));else if(/\btoday\b/i.test(text)&&!dates.length)dates.push(today);
 const offset=normalized.match(/\bin (\d+) (days?|weeks?)\b/i);if(offset&&!dates.length&&!/\b(later|earlier)\b/i.test(text))dates.push(addDays(today,Number(offset[1])*(offset[2].startsWith('week')?7:1)));
 if(dates[0]){if(validDate(dates[0],today)){if(s.date&&(/check[ -]?out/i.test(text)||(!previous.end&&!/check[ -]?in/i.test(text)))&&dates.length===1)s.end=dates[0];else {s.date=dates[0];s.end=undefined;}}else {s.date=undefined;s.end=undefined;}}
 if(dates[1])s.end=validDate(dates[1],today)?dates[1]:undefined;
 const relative=normalized.match(/\b(\d+)\s*days?\s*(later|earlier)\b/i);
 if(relative){const delta=Number(relative[1])*(relative[2].toLowerCase()==='earlier'?-1:1);if(/check[ -]?out/i.test(text)&&s.end)s.end=addDays(s.end,delta);else if(s.date){s.date=addDays(s.date,delta);s.end=s.nights?addDays(s.date,s.nights):undefined;}}
 if(s.date&&!validDate(s.date,today)){s.date=undefined;s.end=undefined;}
 const nights=normalized.match(/\b(\d+)\s*nights?\b/i);if(nights)s.nights=Number(nights[1])>=1&&Number(nights[1])<=30?Number(nights[1]):undefined;
 if(nights&&s.date&&s.nights)s.end=addDays(s.date,s.nights);
 if(s.date&&!s.end&&s.nights)s.end=addDays(s.date,s.nights);
 if(s.date&&s.end){const n=nightsBetween(s.date,s.end);if(n<1||n>30)s.end=undefined;else s.nights=n;}
 const guests=normalized.match(/\b(\d+)\s*(adults?|guests?|people|travell?ers?)\b/i);const kids=normalized.match(/\b(\d+)\s*(?:children|child|kids?)\b/i);const rooms=normalized.match(/\b(\d+)\s*rooms?\b/i);
 if(guests){const total=Number(guests[1]);const children=kids?Number(kids[1]):s.children??0;const n=/adult/i.test(guests[2])?total:total-children;s.adults=n>=1&&n<=9?n:undefined;}
 if(kids)s.children=Math.min(8,Number(kids[1]));
 if(rooms){const n=Number(rooms[1]);s.rooms=n>=1&&n<=9?n:undefined;}
 const bare=normalized.trim().match(/^\d+$/);const step=stayQuestion(previous,true)?.step;
 if(bare&&Number(bare[0])>=1&&Number(bare[0])<=9){if(step==='guests')s.adults=Number(bare[0]);if(step==='rooms')s.rooms=Number(bare[0]);}
 if(/\b(?:under|budget|per night|nightly|no limit|any budget|flexible)\b/i.test(text)||(step==='budget'&&/^[₹€£$]?\s*[\d,]+/.test(text.trim())))s.budget=text;
 if(step==='budget'&&s.budget&&!/per night|a night|nightly|total|no limit|flexible/i.test(text))s.request+=` ${/under|budget|around|about/i.test(text)?text:`under ${text}`} per night`;
 return s;
}
export function completedStay(s:StayIntake):TripQuery|null {
 if(stayQuestion(s))return null;
 return {kind:'hotel',tripType:'one-way',to:s.to!,date:s.date!,returnDate:s.end!,adults:s.adults!,children:s.children??0,rooms:s.rooms!,cabin:'Economy'};
}

/** Recognize follow-ups that amend stay details without repeating the word hotel. */
export function hasStayDetails(text:string):boolean {
 return /\b\d{4}-\d{2}-\d{2}\b|\b(?:today|tomorrow|later|earlier|in \d+ (?:days?|weeks?)|check[ -]?(?:in|out))\b|\b(?:\d+|one|two|three|four|five|six|seven|eight|nine)\s*(?:nights?|adults?|guests?|people|travell?ers?|children|kids?|rooms?)\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?\b/i.test(text);
}
