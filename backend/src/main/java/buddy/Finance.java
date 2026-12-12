package buddy;

import static buddy.App.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@Transactional
class Finance {

  final JdbcTemplate db;

  Finance(JdbcTemplate db) {
    this.db = db;
  }

  record Entry(
    @NotNull UUID request,
    @NotBlank String kind,
    @Positive @Max(100000000000L) long amount,
    @NotNull LocalDate day,
    @NotNull LocalTime time,
    @NotBlank String category,
    @NotBlank String method,
    @NotBlank @Size(max = 120) String title,
    @Size(max = 500) String notes,
    @NotBlank String priority,
    boolean monthly
  ) {}

  @PostMapping("/transactions")
  long add(Principal p, @Valid @RequestBody Entry e) {
    long u = uid(p, db);
    check(!e.day.isAfter(today()) && e.day.getYear() >= 1900);
    long id = db.queryForObject(
      "insert into transactions(uid,request,kind,amount,day,at_time,category,method,title,notes,priority) values(?,?,?,?,?,?,?,?,?,?,?) returning id",
      Long.class,
      u,
      e.request,
      e.kind,
      e.amount,
      e.day,
      e.time,
      e.category,
      e.method,
      e.title,
      e.notes,
      e.priority
    );
    rule(u, id, e);
    return id;
  }

  void rule(long u, long id, Entry e) {
    if (e.monthly) db.update(
      "insert into recurring_transactions(uid,template,due) values(?,?,?) on conflict(template) do nothing",
      u,
      id,
      e.day.plusMonths(1)
    );
    else db.update(
      "delete from recurring_transactions where uid=? and template=?",
      u,
      id
    );
  }

  @PutMapping("/transactions/{id}")
  void edit(Principal p, @PathVariable long id, @Valid @RequestBody Entry e) {
    long u = uid(p, db);
    check(!e.day.isAfter(today()) && e.day.getYear() >= 1900);
    check(
      db.update(
        "update transactions set kind=?,amount=?,day=?,at_time=?,category=?,method=?,title=?,notes=?,priority=?,updated=now() where id=? and uid=? and request=?",
        e.kind,
        e.amount,
        e.day,
        e.time,
        e.category,
        e.method,
        e.title,
        e.notes,
        e.priority,
        id,
        u,
        e.request
      ) == 1
    );
    rule(u, id, e);
  }

  @DeleteMapping("/transactions/{id}")
  void delete(Principal p, @PathVariable long id) {
    check(
      db.update(
        "delete from transactions where id=? and uid=?",
        id,
        uid(p, db)
      ) == 1
    );
  }

  record Batch(
    @NotEmpty @Size(max = 500) List<@Valid @NotNull Entry> entries
  ) {}

  @PostMapping("/transactions/import")
  void batch(Principal p, @Valid @RequestBody Batch batch) {
    long u = uid(p, db);
    db.queryForObject(
      "select id from users where id=? for update",
      Long.class,
      u
    );
    for (Entry e : batch.entries) {
      check(
        !db.queryForObject(
          "select exists(select from transactions where uid=? and day=? and at_time=? and title=? and amount=? and kind=?)",
          Boolean.class,
          u,
          e.day,
          e.time,
          e.title,
          e.amount,
          e.kind
        )
      );
      add(p, e);
    }
  }

  @GetMapping("/transactions")
  Object history(
    Principal p,
    @RequestParam LocalDate from,
    @RequestParam LocalDate to,
    @RequestParam(defaultValue = "") String search,
    @RequestParam(defaultValue = "") String category,
    @RequestParam(defaultValue = "") String method,
    @RequestParam(defaultValue = "0") int page,
    @RequestParam(defaultValue = "new") String sort
  ) {
    check(page >= 0 && page <= 100000 && search.length() <= 120);
    String order = switch (sort) {
      case "amount" -> "amount desc";
      case "old" -> "day,at_time";
      default -> "day desc,at_time desc";
    };
    return db.queryForList(
      """
      select t.id,t.uid,t.kind,t.amount,t.day::text as day,t.at_time::text as at_time,t.category,t.method,t.title,t.notes,t.priority,t.created,t.updated,t.request,r.template is not null monthly from transactions t left join recurring_transactions r on r.template=t.id
      where t.uid=? and day between ? and ? and position(lower(?) in lower(title||' '||coalesce(notes,'')))>0
      and (?='' or category=?) and (?='' or method=?) order by
      """ +
        order +
        ",t.id desc limit 25 offset ?",
      uid(p, db),
      from,
      to,
      search,
      category,
      category,
      method,
      method,
      page * 25
    );
  }

  @GetMapping("/summary")
  Object summary(
    Principal p,
    @RequestParam LocalDate from,
    @RequestParam LocalDate to
  ) {
    check(!from.isAfter(to) && to.isBefore(from.plusYears(2)));
    long u = uid(p, db);
    return Map.of(
      "series",
      db.queryForList(
        "select day::text as day,category,priority,sum(income) income,sum(spent) spent,sum(allocated) allocated,sum(cash) cash from ledger where uid=? and day between ? and ? group by day,category,priority order by day",
        u,
        from,
        to
      ),
      "today",
      db.queryForObject(
        "select coalesce(sum(spent),0) from ledger where uid=? and day=?",
        Long.class,
        u,
        today()
      ),
      "rules",
      db.queryForList(
        "select t.title,t.amount,t.kind,t.priority,r.due::text as due from recurring_transactions r join transactions t on t.id=r.template where r.uid=? order by due",
        u
      ),
      "pending",
      db.queryForList(
        "select * from settlements where confirmed is null and (debtor=? or creditor=?)",
        u,
        u
      ),
      "budgets",
      limits(u),
      "goals",
      db.queryForList("select * from saving_goals where uid=? order by id", u)
    );
  }

  record Budget(
    @Pattern(regexp = "Daily|Weekly|Monthly") @NotNull String period,
    @NotNull @Size(max = 50) String category,
    @Positive @Max(100000000000L) long amount,
    boolean carry
  ) {}

  @PostMapping("/budgets")
  void budget(Principal p, @Valid @RequestBody Budget b) {
    check(
      b.category.isEmpty() ||
        db.queryForObject(
          "select exists(select from categories where name=?)",
          Boolean.class,
          b.category
        )
    );
    LocalDate d = switch (b.period) {
      case "Daily" -> today();
      case "Weekly" -> today().with(DayOfWeek.MONDAY);
      default -> today().withDayOfMonth(1);
    };
    db.update(
      "insert into budgets values(?,?,?,?,?,?) on conflict(uid,period,start_day,category) do update set amount=excluded.amount,carry=excluded.carry",
      uid(p, db),
      b.period,
      d,
      b.category,
      b.amount,
      b.carry
    );
  }

  List<Map<String, Object>> limits(long u) {
    return db.queryForList(
      """
      select b.uid,b.period,b.category,b.start_day,b.carry,b.amount base,
       (b.amount+case when b.carry and prev.carry then greatest(0,prev.amount-coalesce((
         select sum(spent) from ledger l where l.uid=b.uid and l.day>=prev.start_day and l.day<b.start_day and (b.category='' or b.category=l.category)
       ),0)) else 0 end)::bigint amount,
       coalesce((select sum(spent) from ledger l where l.uid=b.uid and l.day between b.start_day and ? and (b.category='' or b.category=l.category)),0)::bigint used
      from budgets b left join budgets prev on b.uid=prev.uid and b.period=prev.period and b.category=prev.category and prev.start_day=case b.period when 'Daily' then b.start_day-1 when 'Weekly' then b.start_day-7 else (b.start_day-interval '1 month')::date end
      where b.uid=? and b.start_day=case b.period when 'Daily' then ? when 'Weekly' then ? else ? end order by b.period,b.category
      """,
      today(),
      u,
      today(),
      today().with(DayOfWeek.MONDAY),
      today().withDayOfMonth(1)
    );
  }

  record Goal(
    @NotBlank @Size(max = 80) String title,
    @Positive @Max(100000000000L) long target,
    @PositiveOrZero long saved
  ) {}

  @PostMapping("/goals")
  void save(Principal p, @Valid @RequestBody Goal g) {
    db.update(
      "insert into saving_goals(uid,title,target,saved) values(?,?,?,?)",
      uid(p, db),
      g.title,
      g.target,
      g.saved
    );
  }

  @PutMapping("/goals/{id}")
  void update(Principal p, @PathVariable long id, @Valid @RequestBody Goal g) {
    check(
      db.update(
        "update saving_goals set title=?,target=?,saved=? where uid=? and id=?",
        g.title,
        g.target,
        g.saved,
        uid(p, db),
        id
      ) == 1
    );
  }

  @GetMapping("/notifications")
  Object notices(Principal p) {
    return db.queryForList(
      "select message,created,case when event like 'split:%' then split_part(event,':',2)::bigint end as group_id from notifications where uid=? order by id desc limit 100",
      uid(p, db)
    );
  }

  @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 60000)
  public void scheduled() {
    var d = today();
    var rules = db.queryForList(
      "select * from recurring_transactions where due<=? order by due limit 200 for update skip locked",
      d
    );
    for (var r : rules) {
      db.update(
        "insert into transactions(uid,request,kind,amount,day,at_time,category,method,title,notes,priority) select uid,gen_random_uuid(),kind,amount,?,at_time,category,method,title,notes,priority from transactions where id=?",
        r.get("due"),
        r.get("template")
      );
      db.update(
        "update recurring_transactions set due=due+interval '1 month' where id=?",
        r.get("id")
      );
    }
    db.update(
      """
      insert into budgets select uid,period,next_day,category,amount,carry from
      (select *,case period when 'Daily' then start_day+1 when 'Weekly' then start_day+7 else (start_day+interval '1 month')::date end next_day from budgets where carry) b
      where next_day<=? on conflict do nothing
      """,
      d
    );
    db.update(
      "insert into notifications(uid,message,event) select g.uid,'Goal reached: '||title,'goal'||g.id from saving_goals g join users u on u.id=g.uid where u.notify and saved=target on conflict do nothing"
    );
    db.update(
      "insert into notifications(uid,message,event) select r.uid,'Due soon: '||title,'bill'||r.id||due from recurring_transactions r join users u on u.id=r.uid join transactions t on t.id=r.template where u.notify and due<=? on conflict do nothing",
      d.plusDays(3)
    );
  }

  @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 300000)
  public void alerts() {
    for (long u : db.queryForList(
      "select distinct uid from budgets join users on users.id=uid where notify",
      Long.class
    )) {
      for (var b : limits(u))
        for (int threshold : new int[] { 50, 75, 90, 100 })
          if (
            (long) b.get("used") * 100 >= (long) b.get("amount") * threshold
          ) {
            String msg =
              b.get("period") +
              " " +
              b.get("category") +
              " budget reached " +
              threshold +
              "%";
            db.update(
              "insert into notifications(uid,message,event) values(?,?,?) on conflict do nothing",
              u,
              msg,
              msg + b.get("start_day")
            );
          }
    }
  }
}
