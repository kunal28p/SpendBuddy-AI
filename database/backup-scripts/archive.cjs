// Local small-database logical archive. Deliberately excludes sessions and one-time tokens.
const {Client}=require('pg')
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path')
const [mode,file,target]=process.argv.slice(2)
const key=Buffer.from(process.env.ARCHIVE_KEY||'','hex')
if(key.length!==32||!file||!['backup','restore'].includes(mode))throw Error('Supply ARCHIVE_KEY (32 random bytes as hex), mode and filename')
const tables=['users','transactions','recurring_transactions','budgets','saving_goals','expense_groups','group_members','group_invitations','group_expenses','expense_shares','settlements','idempotency_keys','notifications','ai_insights','audit_events']
const config={host:'127.0.0.1',port:15432,user:'buddy',password:process.env.DB_PASSWORD,database:'postgres'}
const original=fs.readFileSync(path.join(__dirname,'../../backend/src/main/resources/db/migration/V1__ledger.sql'),'utf8')
const schema=original+'\n'+fs.readFileSync(path.join(__dirname,'../../backend/src/main/resources/db/migration/V2__mobile_guests.sql'),'utf8')
const version=crypto.createHash('sha256').update(schema).digest('hex')
const legacy=crypto.createHash('sha256').update(original).digest('hex')
async function run(){
 let db=new Client(config)
 await db.connect()
 try{
 if(mode==='backup'){
 await db.query('begin isolation level repeatable read read only')
 if((await db.query('select max(version) as v from flyway_schema_history where success')).rows[0].v!=='2')throw Error('Expected V2 schema')
 const data={version}
 for(const t of tables)data[t]=(await db.query('select row_to_json(r)::text as data from '+t+' r')).rows.map(r=>r.data)
 await db.query('commit')
 const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv)
 const encrypted=Buffer.concat([iv,cipher.update(JSON.stringify(data),'utf8'),cipher.final(),cipher.getAuthTag()])
 fs.writeFileSync(file,encrypted,{flag:'wx',mode:0o600})
 console.log('Encrypted snapshot saved',tables.length,'tables')
 }else{
 if(!/^spendbuddy_restore_[0-9]{6,16}$/.test(target))throw Error('New database name must be spendbuddy_restore_ plus digits')
 const buf=fs.readFileSync(file),dec=crypto.createDecipheriv('aes-256-gcm',key,buf.subarray(0,12))
 dec.setAuthTag(buf.subarray(-16))
 const data=JSON.parse(Buffer.concat([dec.update(buf.subarray(12,-16)),dec.final()]).toString())
 if(data.version!==version&&data.version!==legacy)throw Error('Schema checksum mismatch')
 await db.query('create database '+target)
 await db.end()
 db=new Client({...config,database:target})
 await db.connect()
 await db.query('begin')
 await db.query(data.version===legacy?original:schema)
 for(const t of tables){
 for(let i=0;i<data[t].length;i+=500)await db.query('insert into '+t+' overriding system value select * from json_populate_recordset(null::'+t+',$1::json)',['['+data[t].slice(i,i+500).join(',')+']'])
 const seq=(await db.query("select pg_get_serial_sequence($1,'id') as seq where exists(select from information_schema.columns where table_name=$1 and column_name='id' and is_identity='YES')",[t])).rows[0]?.seq
 if(seq)await db.query('select setval($1, coalesce(max(id),0)+1,false) from '+t,[seq])
 const rows=(await db.query('select row_to_json(r)::text as data from '+t+' r')).rows.map(r=>r.data)
 if(JSON.stringify(rows.sort())!==JSON.stringify(data[t].sort()))throw Error('Mismatch for '+t)
 }
 const bad=(await db.query('select gid from balances group by gid having sum(balance)<>0')).rowCount
 if(bad)throw Error('Balance invariant failed')
 await db.query('commit')
 console.log('Verified round trip for',tables.length,'tables and balanced groups in',target)
 }
 }finally{await db.end()}
}
run().catch(e=>{console.error(e.message);process.exitCode=1})