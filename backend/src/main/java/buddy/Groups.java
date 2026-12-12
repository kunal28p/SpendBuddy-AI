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
@RequestMapping("/api/v1/groups")
@Transactional
class Groups {

  final JdbcTemplate db;

  Groups(JdbcTemplate db) {
    this.db = db;
  }

  record Name(@NotBlank @Size(max = 70) String name) {}

  record Guest(
    @Size(max = 60) String name,
    @NotBlank @Size(max = 32) String mobile
  ) {}

  record Creation(
    @NotBlank @Size(max = 70) String name,
    @Size(max = 99) List<@NotBlank @Email @Size(max = 100) String> emails,
    @Size(max = 99) List<@Valid @NotNull Guest> guests
  ) {
    Creation(String name, List<String> emails) {
      this(name, emails, null);
    }
  }

  @PostMapping
  long create(Principal p, @Valid @RequestBody Creation n) {
    long u = uid(p, db),
      g = db.queryForObject(
        "insert into expense_groups(name,owner) values(?,?) returning id",
        Long.class,
        n.name,
        u
      );
    db.update("insert into group_members values(?,?)", g, u);
    check(
      (n.guests == null ? 0 : n.guests.size()) +
        (n.emails == null ? 0 : n.emails.size()) <=
        99
    );
    if (n.guests != null) for (Guest guest : n.guests) insertGuest(g, guest);
    if (n.emails != null) {
      var unique = new HashSet<String>();
      for (String email : n.emails) {
        check(unique.add(email.toLowerCase(Locale.ROOT)));
        invite(p, g, new Invite(email));
      }
    }
    return g;
  }

  static String normalizeMobile(String value) {
    String s = value.replaceAll("[\\s()\\-]", "");
    if (s.matches("[6-9][0-9]{9}")) s = "+91" + s;
    else if (s.matches("91[6-9][0-9]{9}")) s = "+" + s;
    check(
      s.matches("\\+[1-9][0-9]{7,14}") &&
        (!s.startsWith("+91") || s.matches("\\+91[6-9][0-9]{9}"))
    );
    return s;
  }

  private long insertGuest(long g, Guest guest) {
    String mobile = normalizeMobile(guest.mobile);
    String name =
      guest.name == null || guest.name.isBlank()
        ? "Guest " +
          (db.queryForObject(
            "select count(*) from group_members where gid=?",
            Integer.class,
            g
          ) +
            1)
        : guest.name.strip();
    check(!name.matches("(?s).*\\p{Cntrl}.*"));
    long id = db.queryForObject(
      "insert into users(name,notify) values(?,false) returning id",
      Long.class,
      name
    );
    db.update(
      "insert into group_members(gid,uid,mobile) values(?,?,?)",
      g,
      id,
      mobile
    );
    return id;
  }

  @PostMapping("/{g}/guests")
  long addGuest(
    Principal p,
    @PathVariable long g,
    @Valid @RequestBody Guest guest
  ) {
    long u = uid(p, db);
    check(lock(g, u) == u);
    check(
      db.queryForObject(
        "select count(*) from group_members where gid=?",
        Integer.class,
        g
      ) < 100
    );
    return insertGuest(g, guest);
  }

  @PutMapping("/{g}/guests/{id}")
  void editGuest(
    Principal p,
    @PathVariable long g,
    @PathVariable long id,
    @Valid @RequestBody Guest guest
  ) {
    long u = uid(p, db);
    check(lock(g, u) == u);
    check(
      db.update(
        "update group_members m set mobile=? from users u where m.gid=? and m.uid=? and m.uid=u.id and u.email is null",
        normalizeMobile(guest.mobile),
        g,
        id
      ) == 1
    );
    if (guest.name != null && !guest.name.isBlank()) {
      check(!guest.name.matches("(?s).*\\p{Cntrl}.*"));
      db.update(
        "update users set name=? where id=? and email is null",
        guest.name.strip(),
        id
      );
    }
  }

  @GetMapping
  Object list(Principal p) {
    long u = uid(p, db);
    return Map.of(
      "groups",
      db.queryForList(
        "select g.*,b.balance,(select count(*) from group_members m join users u on u.id=m.uid where m.gid=g.id and u.password is distinct from '!') member_count,(select count(*) from group_invitations i where i.gid=g.id and i.expires>now()) pending_count from expense_groups g join balances b on g.id=b.gid where b.uid=?",
        u
      ),
      "invites",
      db.queryForList(
        "select i.id,g.name from group_invitations i join expense_groups g on g.id=i.gid where uid=? and expires>now()",
        u
      )
    );
  }

  long lock(long g, long u) {
    return db.queryForObject(
      "select owner from expense_groups join group_members on gid=id where gid=? and uid=? for update of expense_groups",
      Long.class,
      g,
      u
    );
  }

  @PutMapping("/{g}")
  void rename(Principal p, @PathVariable long g, @Valid @RequestBody Name n) {
    long u = uid(p, db);
    check(lock(g, u) == u);
    db.update("update expense_groups set name=? where id=?", n.name, g);
  }

  record Invite(@Email @NotBlank @Size(max = 100) String email) {}

  @PostMapping("/{g}/invite")
  void invite(Principal p, @PathVariable long g, @Valid @RequestBody Invite i) {
    long u = uid(p, db);
    check(lock(g, u) == u);
    long target = db.queryForObject(
      "select id from users where email=lower(?) and id not in(select uid from group_members where gid=?)",
      Long.class,
      i.email,
      g
    );
    db.update(
      "insert into group_invitations(gid,uid) values(?,?) on conflict(gid,uid) do update set expires=excluded.expires,id=excluded.id",
      g,
      target
    );
    notice(
      target,
      "New group invitation · " +
        db.queryForObject(
          "select name from expense_groups where id=?",
          String.class,
          g
        ) +
        ". Open Groups to accept or decline."
    );
  }

  @PostMapping("/invite/{id}")
  void accept(
    Principal p,
    @PathVariable UUID id,
    @RequestParam boolean accept
  ) {
    long u = uid(p, db);
    long g = db.queryForObject(
      "delete from group_invitations where id=? and uid=? and expires>now() returning gid",
      Long.class,
      id,
      u
    );
    if (accept) db.update("insert into group_members values(?,?)", g, u);
  }

  void notice(long target, String event) {
    db.update(
      "insert into notifications(uid,message,event) select id,?,gen_random_uuid()::text from users where id=? and notify",
      event,
      target
    );
  }

  List<Map<String, Object>> members(long g) {
    return db.queryForList(
      "select b.*, u.password is distinct from '!' as active,u.email is null as guest from balances b join users u on u.id=b.uid where gid=? order by uid",
      g
    );
  }

  Map<Long, Long> net(List<Map<String, Object>> rows) {
    var b = new TreeMap<Long, Long>();
    rows.forEach(r -> b.put((Long) r.get("uid"), (Long) r.get("balance")));
    return b;
  }

  @GetMapping("/{g}")
  Object detail(Principal p, @PathVariable long g) {
    long u = uid(p, db);
    check(
      db.queryForObject(
        "select exists(select from group_members where gid=? and uid=?)",
        Boolean.class,
        g,
        u
      )
    );
    var m = members(g);
    var contacts = db.queryForList(
      "select m.uid,m.mobile from group_members m join expense_groups eg on eg.id=m.gid where m.gid=? and eg.owner=? and m.mobile is not null",
      g,
      u
    );
    return Map.of(
      "contacts",
      contacts,
      "members",
      m,
      "suggestions",
      Split.simplify(net(m)),
      "expenses",
      db.queryForList(
        "select id,gid,payer,title,category,amount,day::text as day,mode,author,created from group_expenses where gid=? order by id desc",
        g
      ),
      "shares",
      db.queryForList("select * from expense_shares where gid=?", g),
      "payments",
      db.queryForList(
        "select * from settlements where gid=? order by id desc",
        g
      ),
      "audit",
      db.queryForList(
        "select * from audit_events where gid=? order by id desc limit 100",
        g
      )
    );
  }

  void start(long g, long u, UUID request) {
    lock(g, u);
    db.update("insert into idempotency_keys values(?,?)", u, request);
  }

  void audit(long u, long g, String event) {
    db.update(
      "insert into audit_events(uid,gid,event) values(?,?,?)",
      u,
      g,
      event
    );
  }

  record Bill(
    @NotNull UUID request,
    @Positive long payer,
    @NotBlank @Size(max = 120) String title,
    @NotBlank String category,
    @Positive @Max(100000000000L) long amount,
    @NotNull LocalDate day,
    @NotBlank String mode,
    @NotEmpty @Size(max = 100) Map<Long, Long> parts
  ) {}

  @PostMapping("/{g}/expenses")
  void expense(Principal p, @PathVariable long g, @Valid @RequestBody Bill b) {
    long u = uid(p, db);
    start(g, u, b.request);
    check(!b.day.isAfter(today()) && b.day.getYear() >= 1900);
    var shares = Split.calculate(b.amount, b.mode, b.parts);
    long id = db.queryForObject(
      "insert into group_expenses(gid,payer,title,category,amount,day,mode,author) values(?,?,?,?,?,?,?,?) returning id",
      Long.class,
      g,
      b.payer,
      b.title,
      b.category,
      b.amount,
      b.day,
      b.mode,
      u
    );
    shares.forEach((who, n) ->
      db.update("insert into expense_shares values(?,?,?,?)", g, id, who, n)
    );
    audit(u, g, "Expense #" + id);
    notifySplit(g, id, b, shares);
  }

  private static String rupees(long amount) {
    return "₹" + java.math.BigDecimal.valueOf(amount, 2).toPlainString();
  }

  private void notifySplit(long g, long id, Bill bill, Map<Long, Long> shares) {
    var people = members(g);
    var names = new HashMap<Long, String>();
    for (var member : people)
      if (Boolean.TRUE.equals(member.get("active"))) names.put(
        (Long) member.get("uid"),
        (String) member.get("name")
      );
    check(
      names.containsKey(bill.payer) &&
        names.keySet().containsAll(shares.keySet())
    );
    String group = db.queryForObject(
      "select name from expense_groups where id=?",
      String.class,
      g
    );
    String summary =
      "New group expense · " +
      group +
      " · " +
      bill.title +
      " · " +
      names.get(bill.payer) +
      " paid " +
      rupees(bill.amount) +
      " for " +
      shares.size() +
      (shares.size() == 1 ? " person. " : " people. ");
    var payments = Split.simplify(net(people));
    List<Object[]> notices = new ArrayList<>();
    for (long user : names.keySet()) {
      long share = shares.getOrDefault(user, 0L);
      var message = new StringBuilder(summary);
      if (shares.containsKey(user)) message
        .append("Your share: ")
        .append(rupees(share))
        .append(". ");
      else message.append("You have no share in this bill. ");
      if (user == bill.payer || share > 0) {
        List<String> instructions = new ArrayList<>();
        for (var payment : payments) {
          if (
            payment.debtor() == user && names.containsKey(payment.creditor())
          ) instructions.add(
            "Pay " +
              names.get(payment.creditor()) +
              " " +
              rupees(payment.amount())
          );
          if (
            payment.creditor() == user && names.containsKey(payment.debtor())
          ) instructions.add(
            "Receive " +
              rupees(payment.amount()) +
              " from " +
              names.get(payment.debtor())
          );
        }
        if (!instructions.isEmpty()) message
          .append("Group balance at posting: ")
          .append(String.join("; ", instructions))
          .append(".");
        else message.append("Check Settlements for your current balance.");
      }
      notices.add(new Object[] {
        message.toString(),
        "split:" + g + ":" + id,
        user,
      });
    }
    db.batchUpdate(
      "insert into notifications(uid,message,event) select id,?,? from users where id=? and notify on conflict do nothing",
      notices
    );
  }

  record Payment(
    @NotNull UUID request,
    @Positive long creditor,
    @Positive @Max(100000000000L) long amount
  ) {}

  void available(long g, long d, long c, long amount) {
    var b = net(members(g));
    check(b.getOrDefault(d, 0L) <= -amount && b.getOrDefault(c, 0L) >= amount);
  }

  record GuestPayment(
    @NotNull UUID request,
    @Positive long debtor,
    @Positive long creditor,
    @Positive @Max(100000000000L) long amount
  ) {}

  @PostMapping("/{g}/guest-payments")
  void recordGuestPayment(
    Principal p,
    @PathVariable long g,
    @Valid @RequestBody GuestPayment a
  ) {
    long u = uid(p, db);
    long owner = lock(g, u);
    var guests = db.queryForList(
      "select m.uid from group_members m join users x on x.id=m.uid where m.gid=? and x.email is null",
      Long.class,
      g
    );
    boolean d = guests.contains(a.debtor),
      c = guests.contains(a.creditor);
    check(
      (d && c && owner == u) || (d && a.creditor == u) || (c && a.debtor == u)
    );
    available(g, a.debtor, a.creditor, a.amount);
    db.update("insert into idempotency_keys values(?,?)", u, a.request);
    long id = db.queryForObject(
      "insert into settlements(gid,debtor,creditor,amount,confirmed) values(?,?,?,?,now()) returning id",
      Long.class,
      g,
      a.debtor,
      a.creditor,
      a.amount
    );
    audit(u, g, "Recorded guest payment #" + id);
  }

  @PostMapping("/{g}/payments")
  void pay(Principal p, @PathVariable long g, @Valid @RequestBody Payment a) {
    long u = uid(p, db);
    start(g, u, a.request);
    check(
      db.queryForObject(
        "select exists(select from users where id=? and email is not null)",
        Boolean.class,
        a.creditor
      )
    );
    available(g, u, a.creditor, a.amount);
    check(
      !db.queryForObject(
        "select exists(select from settlements where gid=? and confirmed is null and (debtor=? or creditor=?))",
        Boolean.class,
        g,
        u,
        a.creditor
      )
    );
    long id = db.queryForObject(
      "insert into settlements(gid,debtor,creditor,amount) values(?,?,?,?) returning id",
      Long.class,
      g,
      u,
      a.creditor,
      a.amount
    );
    notice(a.creditor, "Settlement awaiting confirmation");
    audit(u, g, "Proposed #" + id);
  }

  @PostMapping("/{g}/payments/{id}")
  void confirm(
    Principal p,
    @PathVariable long g,
    @PathVariable long id,
    @RequestParam boolean accept
  ) {
    long u = uid(p, db);
    lock(g, u);
    var a = db.queryForMap(
      "select * from settlements where id=? and gid=? and creditor=? and confirmed is null",
      id,
      g,
      u
    );
    if (accept) {
      available(g, (Long) a.get("debtor"), u, (Long) a.get("amount"));
      db.update("update settlements set confirmed=now() where id=?", id);
    } else db.update("delete from settlements where id=?", id);
    audit(u, g, (accept ? "Confirmed #" : "Declined #") + id);
  }
}
