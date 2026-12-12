import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
if(!/^jdbc:postgresql:\/\/127\.0\.0\.1:15432\/spendbuddy_test_\d+$/.test(process.env.DB_URL))throw Error('Use a dedicated test database')
const url='http://127.0.0.1:8081'
let app
async function start(){
 app=spawn('java',['-jar',process.env.TEST_JAR||'backend/target/verified/spendbuddy-1.0.0.jar','--spring.profiles.active=local','--server.port=8081'],{windowsHide:true,stdio:'ignore'})
 for(let i=0;i<60;i++){
 await wait(1000)
 if(app.exitCode!==null)throw Error('Test API stopped')
 try{if((await fetch(url+'/actuator/health')).ok)return}catch{}
 }
 throw Error('API timeout')
}
async function stop(){if(app&&app.exitCode===null){const done=once(app,'exit');app.kill();await done}}
let cookie=''
async function call(path,body,method=body?'POST':'GET'){
 const headers={}
 if(method!=='GET'){
 headers['X-CSRF-TOKEN']=(await call('/csrf')).token
 if(!(body instanceof URLSearchParams))headers['Content-Type']='application/json'
 }
 headers.cookie=cookie
 const r=await fetch(url+'/api/v1'+path,{headers,method,body:body instanceof URLSearchParams?body:JSON.stringify(body)})
 assert.ok(r.ok,path+' '+r.status)
 cookie=r.headers.get('set-cookie')?.split(';')[0]??cookie
 const data=await r.text()
 return data?JSON.parse(data):null
}
try{
 await start()
 const email=randomUUID()+'@example.test',password=randomUUID(),day=new Date().toISOString().slice(0,10)
 await call('/register',{name:'Restart',email,password})
 await call('/login',new URLSearchParams({username:email,password}))
 const id=await call('/transactions',{request:randomUUID(),day,time:'09:30',method:'UPI',title:'Book',amount:1201,priority:'Essential',kind:'Expense',category:'Education',monthly:false})
 await stop()
 await start()
 assert.equal((await call('/me')).email,email)
 const [row]=await call('/transactions?from='+day+'&to='+day)
 assert.equal(row.id,id)
 assert.equal(row.amount,1201)
 await call('/me?confirm=true',undefined,'DELETE')
 console.log('PASS: session and ledger survived API process restart')
} finally {await stop()}