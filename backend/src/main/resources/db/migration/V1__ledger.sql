create table spring_session(primary_id char(36) primary key, session_id char(36) unique not null,creation_time bigint not null,last_access_time bigint not null,max_inactive_interval int not null,expiry_time bigint not null,principal_name varchar(100));
create index expiry on spring_session(expiry_time);
create index principal on spring_session(principal_name);
create table spring_session_attributes(session_primary_id char(36) references spring_session on delete cascade,attribute_name varchar(200),attribute_bytes bytea not null,primary key(session_primary_id,attribute_name));

create table users(id bigint generated always as identity primary key,email varchar(100) unique not null,password varchar(255) not null,name varchar(255) not null,verified boolean not null default false,notify boolean not null default true);
create table tokens(hash text primary key,uid bigint not null references users on delete cascade,purpose text not null,expires timestamptz not null,unique(uid,purpose));
create table categories(name text primary key);
insert into categories values ('Food and snacks'),('Hostel and rent'),('Transportation'),('College fees'),('Education'),('Shopping'),('Mobile recharge'),('Entertainment'),('Health'),('Subscriptions'),('Other');
create domain money_paise as bigint check(value between 1 and 100000000000);
create table transactions(id bigint generated always as identity primary key,uid bigint not null references users on delete cascade,kind text not null check(kind in ('Income','Expense')),amount money_paise not null,day date not null,at_time time not null,category text not null references categories,method text not null check(method in ('Cash','UPI','Debit card','Credit card','Bank transfer','Other')),title text not null,notes text,priority text not null check(priority in ('Essential','Optional','Unclassified')),created timestamptz default now(),updated timestamptz default now(),request uuid not null,unique(uid,request));
create index history on transactions(uid,day desc,id desc);
create table recurring_transactions(id bigint generated always as identity primary key,uid bigint references users on delete cascade,template bigint unique references transactions on delete cascade,due date not null);
create table budgets(uid bigint references users on delete cascade,period text check(period in ('Daily','Weekly','Monthly')),start_day date,category text default '',amount money_paise not null,carry boolean default false,primary key(uid,period,start_day,category));
create table saving_goals(id bigint generated always as identity primary key,uid bigint references users on delete cascade,title text not null,target money_paise not null,saved bigint not null check(saved between 0 and target));
create table expense_groups(id bigint generated always as identity primary key,name text not null,owner bigint not null references users);
create table group_members(gid bigint references expense_groups on delete cascade,uid bigint references users,primary key(gid,uid));
create index memberships on group_members(uid,gid);
create table group_invitations(id uuid primary key default gen_random_uuid(),gid bigint references expense_groups on delete cascade,uid bigint references users on delete cascade,expires timestamptz default now()+interval '48 hours',unique(gid,uid));
create table group_expenses(id bigint generated always as identity primary key,gid bigint not null,payer bigint not null,title text not null,category text references categories,amount money_paise not null,day date not null,mode text not null,author bigint not null references users,created timestamptz default now(),foreign key(gid,payer) references group_members,unique(gid,id));
create table expense_shares(gid bigint,expense bigint,uid bigint,amount bigint not null check(amount>=0),primary key(expense,uid),foreign key(gid,expense) references group_expenses(gid,id),foreign key(gid,uid) references group_members);
create index allocated on expense_shares(uid,expense);
create table settlements(id bigint generated always as identity primary key,gid bigint not null,debtor bigint not null,creditor bigint not null,amount money_paise not null,created timestamptz default now(),confirmed timestamptz,check(debtor<>creditor),foreign key(gid,debtor) references group_members,foreign key(gid,creditor) references group_members);
create table idempotency_keys(uid bigint references users on delete cascade,request uuid,primary key(uid,request));
create table notifications(id bigint generated always as identity primary key,uid bigint references users on delete cascade,message text not null,event text not null,created timestamptz default now(),unique(uid,event));
create table ai_insights(uid bigint references users on delete cascade,day date,summary text not null,primary key(uid,day));
create table audit_events(id bigint generated always as identity primary key,uid bigint references users on delete set null,gid bigint references expense_groups,event text not null,created timestamptz default now());
create view ledger as
select uid,day,category,priority,case when kind='Income' then amount else 0 end income,case when kind='Expense' then amount else 0 end spent,0::bigint allocated,case when kind='Expense' then -amount else amount end cash from transactions
union all select uid,day,category,'Unclassified',0,s.amount,s.amount,0 from expense_shares s join group_expenses e on e.id=s.expense
union all select payer,day,category,'Unclassified',0,0,0,-amount from group_expenses
union all select debtor,(confirmed at time zone 'Asia/Kolkata')::date,'Other','Unclassified',0,0,0,-amount from settlements where confirmed is not null
union all select creditor,(confirmed at time zone 'Asia/Kolkata')::date,'Other','Unclassified',0,0,0,amount from settlements where confirmed is not null;
create view balances as
select m.gid,m.uid,u.name,coalesce(sum(paid),0)::bigint paid,coalesce(sum(owed),0)::bigint owed,coalesce(sum(paid-owed+settled),0)::bigint balance
from group_members m join users u on u.id=m.uid left join (
select gid,payer uid,amount paid,0 owed,0 settled from group_expenses
union all select gid,uid,0,amount,0 from expense_shares
union all select gid,debtor,0,0,amount from settlements where confirmed is not null
union all select gid,creditor,0,0,-amount from settlements where confirmed is not null
) a on a.gid=m.gid and a.uid=m.uid group by m.gid,m.uid,u.name;
