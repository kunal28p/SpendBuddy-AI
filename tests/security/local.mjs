// Fixed loopback target. Operates only on fresh synthetic test accounts.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const base='http://127.0.0.1:8080/api/v1'
async function account(){
 const email=randomUUID()+'@example.test',password=randomUUID()
 let cookie=''
 async function request(path,data,method=data?'POST':'GET',expected=200){
 const headers={cookie}
 if(method!=='GET'){
 const r=await fetch(base+'/csrf',{headers})
 cookie=r.headers.get('set-cookie')?.split(';')[0]??cookie
 headers.cookie=cookie
 headers['X-CSRF-TOKEN']=(await r.json()).token
 if(!(data instanceof URLSearchParams))headers['Content-Type']='application/json'
 }
 const r=await fetch(base+path,{method,headers,body:data instanceof URLSearchParams?data:JSON.stringify(data)})
 cookie=r.headers.get('set-cookie')?.split(';')[0]??cookie
 assert.equal(r.status,expected,path+' returned '+r.status)
 const text=await r.text()
 return text?JSON.parse(text):null
 }
 await request('/register',{email,password,name:'Synthetic'})
 const login=p=>request('/login',new URLSearchParams({username:email,password:p}),'POST',204)
 await login(password)
 const me=await request('/me')
 return {email,password,request,login,id:me.id,cookie}
}
const a=await account(),b=await account()
assert.equal((await fetch(base+'/transactions',{method:'POST',headers:{cookie:a.cookie}})).status,403)
assert.equal((await fetch(base+'/me')).status,401)
const day=new Date().toISOString().slice(0,10),entry={amount:500,request:randomUUID(),title:'Test',day,time:'10:00',category:'Other',notes:'',monthly:false,priority:'Optional',method:'UPI',kind:'Expense'}
const id=await a.request('/transactions',entry)
assert.equal((await a.request('/transactions?from='+day+'&to='+day))[0]?.day,day);await b.request('/transactions/'+id,entry,'PUT',400)
await b.request('/transactions/'+id,null,'DELETE',400)
await a.request('/transactions',entry,'POST',400)
await a.request('/transactions',{...entry,request:randomUUID(),amount:-1},'POST',400)
await a.request('/transactions',{...entry,request:randomUUID(),day:'2026-02-30'},'POST',400)
await a.request('/transactions/import',{entries:[entry]},'POST',400)
const g='/groups/'+await a.request('/groups',{name:'Synthetic'})
await b.request(g,undefined,'GET',400)
await a.request(g+'/invite',{email:b.email})
const invite=(await b.request('/groups')).invites[0]
await b.request('/groups/invite/'+invite.id+'?accept=true',{})
const bill={payer:a.id,day,amount:1001,title:'Synthetic',mode:'Percentage',category:'Other',parts:{[a.id]:5000,[b.id]:5000},request:randomUUID()}
await a.request(g+'/expenses',bill)
await a.request(g+'/expenses',bill,'POST',400)
await a.request(g+'/expenses',{...bill,parts:{[a.id]:9999},request:randomUUID()},'POST',400)
const pay=()=>b.request(g+'/payments',{request:randomUUID(),creditor:a.id,amount:300})
const results=await Promise.allSettled([pay(),pay()])
assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
const payments=(await a.request(g)).payments
assert.equal(payments.length,1)
await a.request(g+'/payments/'+payments[0].id+'?accept=true',{})
assert.equal((await b.request(g)).members.reduce((sum,m)=>sum+m.balance,0),0)
console.log('Access, CSRF, validation, duplicate handling and concurrent payment checks passed')
async function code(verify){
 await a.request('/token',{email:a.email,verify})
 const inbox='http://127.0.0.1:8025/api/v1/'
 const mail=(await (await fetch(inbox+'messages')).json()).messages.find(m=>m.To[0].Address===a.email)
 return (await (await fetch(inbox+'message/'+mail.ID)).json()).Text.trim().split(' ').pop()
}
await a.request('/redeem',{proof:await code(true)})
assert.equal((await a.request('/me')).verified,true)
const proof=await code(false),password=randomUUID()
await b.request('/redeem',{proof,password})
await b.request('/redeem',{proof,password},'POST',400)
await a.request('/me',undefined,'GET',401)
await a.login(password)
console.log('Mailpit verification, token single use, session invalidation and reset login passed')
const start=Date.now(),answer=await a.request('/ask',{question:'How much did I spend?'})
console.log('Companion',answer.source,Date.now()-start,'ms')
assert.equal(answer.values['Month to date'],1001)
await a.request('/me?confirm=true',undefined,'DELETE')
await b.request('/me?confirm=true',undefined,'DELETE')
console.log('Account deletion passed')