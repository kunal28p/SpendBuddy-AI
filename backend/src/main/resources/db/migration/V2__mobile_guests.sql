-- A guest is a ledger identity without an email, password or login.
alter table users alter column email drop not null, alter column password drop not null;
alter table users add constraint account_or_guest check (
  (email is not null and password is not null) or
  (email is null and password is null and not verified and not notify)
);
alter table group_members add column mobile varchar(16)
  check (mobile is null or mobile ~ '^\+[1-9][0-9]{7,14}$');
create unique index guest_number_per_group on group_members(gid,mobile) where mobile is not null;