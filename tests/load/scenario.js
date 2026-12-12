import http from 'k6/http'
import {check,sleep} from 'k6'
import {Trend} from 'k6/metrics'
const base='http://127.0.0.1:8081/api/v1'
const latency=new Trend('ordinary_ms',true)
export const options={vus:100,duration:__ENV.DURATION||'10m',thresholds:{http_req_failed:['rate<0.01'],ordinary_ms:['p(95)<500'],checks:['rate>0.99']}}
export function setup(){
 const sessions={}
 for(let i=1;i<=10;i++){
 const jar=new http.CookieJar()
 const token=http.get(base+'/csrf',{jar}).json('token')
 const r=http.post(base+'/login',{username:'test'+i+'@example.test',password:__ENV.LOAD_PASSWORD},{headers:{'X-CSRF-TOKEN':token},jar})
 if(r.status!==204)throw Error('Login '+r.status)
 const csrf=http.get(base+'/csrf',{jar}).json('token')
 sessions[i]={csrf,cookie:jar.cookiesForURL(base).SESSION[0]}
 }
 return sessions
}
function uuid(){return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{let n=Math.floor(Math.random()*16);return(c==='x'?n:8+(n%4)).toString(16)})}
export default function(sessions){
 const g=__VU,owner=(g-1)%10+1,other=owner%10+1,group='/groups/'+g,day=new Date().toISOString().slice(0,10)
 function send(user,url,body){
 const {csrf,cookie}=sessions[user]
 const r=http.request(body?'POST':'GET',base+url,body?JSON.stringify(body):null,{headers:{'X-CSRF-TOKEN':csrf,'Content-Type':'application/json'},cookies:{SESSION:{value:cookie,replace:true}},tags:{name:url.replace(/\d+/g,'id')}})
 latency.add(r.timings.duration)
 check(r,{'successful request':v=>v.status===200})
 return r
 }
 switch(__ITER%6){
 case 0:send(owner,'/summary?from='+day.slice(0,7)+'-01&to='+day);break
 case 1:send(owner,'/transactions',{request:uuid(),kind:'Expense',amount:500,day,time:'12:00',title:'Synthetic',category:'Other',method:'Cash',priority:'Essential'});break
 case 2:send(owner,group+'/expenses',{request:uuid(),payer:owner,title:'Test',category:'Other',day,amount:200,mode:'Equal',parts:{[owner]:1,[other]:1}});break
 case 3:send(other,group+'/payments',{request:uuid(),creditor:owner,amount:100});break
 case 4:{const r=send(owner,group);if(r.status===200){const p=r.json('payments').find(x=>!x.confirmed);if(p)send(owner,group+'/payments/'+p.id+'?accept=true',{})}break}
 default:send(owner,'/transactions?from='+day.slice(0,4)+'-01-01&to='+day)
 }
 sleep(3+Math.random())
}