// This utility only operates on a dedicated disposable local database.
const {Client}=require('pg')
const database='spendbuddy_load_'+process.env.RUN_ID
if(!/^spendbuddy_load_\d{6,16}$/.test(database))throw Error('Supply numeric RUN_ID')
const mode=process.argv[2]
const db=new Client({host:'127.0.0.1',port:15432,user:'buddy',password:process.env.DB_PASSWORD,database:mode==='create'?'postgres':database})
async function run(){
 await db.connect()
 if(mode==='create')await db.query('create database '+database)
 if(mode==='seed'){
 const base='http://127.0.0.1:8081/api/v1'
 const res=await fetch(base+'/csrf'),cookie=res.headers.get('set-cookie').split(';')[0]
 const register=await fetch(base+'/register',{method:'POST',headers:{cookie,'Content-Type':'application/json','X-CSRF-TOKEN':(await res.json()).token},body:JSON.stringify({email:'test1@example.test',name:'Test 1',password:process.env.LOAD_PASSWORD})})
 if(!register.ok)throw Error('Registration failed '+register.status)
 await db.query(`begin;
 insert into users(email,name,password) select 'test'||n||'@example.test','Test '||n,password from users cross join generate_series(2,10) n where id=1 order by n;
 insert into transactions(uid,kind,amount,day,at_time,category,method,title,priority,request)
 select 1+(n%10),'Expense',100+n%15000,current_date-(n/10)%365,'10:00','Food and snacks','Cash','Synthetic '||n,'Optional',gen_random_uuid() from generate_series(1,100000) n;
 insert into expense_groups(name,owner) select 'Test group '||n,1+(n-1)%10 from generate_series(1,100) n order by n;
 insert into group_members select id,owner from expense_groups union all select id,owner%10+1 from expense_groups;
 commit; analyze;`)
 }
 console.log((await db.query(mode==='create'?'select current_database()':`select (select count(*) from transactions) entries,(select count(*) from group_expenses) bills,(select count(*) from settlements where confirmed is not null) confirmed,
 (select count(*) from (select gid from balances group by gid having sum(balance)<>0) a) inconsistent_groups,
 (select count(*) from (select id from group_expenses join expense_shares on id=expense group by id having sum(expense_shares.amount)<>max(group_expenses.amount)) b) invalid_splits,
 (select count(*)-count(distinct request) from transactions) duplicate_keys`)).rows)
}
run().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>db.end())