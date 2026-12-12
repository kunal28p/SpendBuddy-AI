package buddy;

import static buddy.App.*;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
class Accounts {

  final Users users;
  final JdbcTemplate db;
  final BCryptPasswordEncoder bcrypt;
  final MailSender mail;

  Accounts(
    Users users,
    JdbcTemplate db,
    BCryptPasswordEncoder bcrypt,
    MailSender mail
  ) {
    this.users = users;
    this.db = db;
    this.bcrypt = bcrypt;
    this.mail = mail;
  }

  @GetMapping("/csrf")
  Map<String, String> csrf(CsrfToken token) {
    return Map.of("token", token.getToken());
  }

  record Signup(
    @NotBlank @Email @Size(max = 100) String email,
    @NotBlank @Size(max = 60) String name,
    @NotBlank @Size(min = 12, max = 72) String password
  ) {}

  String encode(String s) {
    check(s.getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= 72);
    return bcrypt.encode(s);
  }

  @PostMapping("/register")
  void register(@Valid @RequestBody Signup s) {
    Account a = new Account();
    a.email = s.email.toLowerCase(Locale.ROOT);
    a.name = s.name;
    a.password = encode(s.password);
    users.save(a);
  }

  @GetMapping("/me")
  Object me(Principal p) {
    return db.queryForMap(
      "select id,name,email,verified,notify from users where email=?",
      p.getName()
    );
  }

  record Profile(@NotBlank @Size(max = 60) String name, boolean notifyMe) {}

  @PutMapping("/me")
  void profile(Principal p, @Valid @RequestBody Profile a) {
    db.update(
      "update users set name=?,notify=? where email=?",
      a.name,
      a.notifyMe,
      p.getName()
    );
  }

  record TokenRequest(
    @NotBlank @Email @Size(max = 100) String email,
    boolean verify
  ) {}

  static String hash(String s) {
    try {
      return HexFormat.of().formatHex(
        java.security.MessageDigest.getInstance("SHA-256").digest(
          s.getBytes(java.nio.charset.StandardCharsets.UTF_8)
        )
      );
    } catch (Exception e) {
      throw new IllegalStateException();
    }
  }

  @PostMapping("/token")
  @Transactional
  void token(Principal p, @Valid @RequestBody TokenRequest t) {
    String email = t.email.toLowerCase(Locale.ROOT);
    if (t.verify) check(p != null && p.getName().equals(email));
    var a = users.findByEmail(email);
    if (a.isEmpty()) return;
    String code = UUID.randomUUID().toString();
    String purpose = t.verify ? "verify" : "reset";
    db.update(
      "insert into tokens values(?,?,?,now()+interval '20 minutes') on conflict(uid,purpose) do update set hash=excluded.hash,expires=excluded.expires",
      hash(code),
      a.get().id,
      purpose
    );
    var msg = new SimpleMailMessage();
    msg.setFrom("buddy@spendbuddy.local");
    msg.setTo(email);
    msg.setSubject("SpendBuddy " + purpose);
    msg.setText("Single-use code for 20 minutes: " + code);
    mail.send(msg);
  }

  record Change(
    @NotBlank @Size(max = 100) String proof,
    @Size(min = 12, max = 72) String password
  ) {}

  @PostMapping("/redeem")
  @Transactional
  void redeem(@Valid @RequestBody Change c) {
    var t = db.queryForMap(
      "delete from tokens where hash=? and expires>now() returning uid,purpose",
      hash(c.proof)
    );
    if (t.get("purpose").equals("verify")) db.update(
      "update users set verified=true where id=?",
      t.get("uid")
    );
    else {
      check(c.password != null && !c.password.isBlank());
      reset((Long) t.get("uid"), c.password);
    }
  }

  void reset(long id, String password) {
    db.update("update users set password=? where id=?", encode(password), id);
    db.update("delete from tokens where uid=?", id);
    db.update(
      "delete from spring_session where principal_name=(select email from users where id=?)",
      id
    );
  }

  @PostMapping("/password")
  @Transactional
  void change(Principal p, @Valid @RequestBody Change c, HttpServletRequest q) {
    var a = users.findByEmail(p.getName()).orElseThrow();
    check(
      c.password != null &&
        !c.password.isBlank() &&
        bcrypt.matches(c.proof, a.password)
    );
    reset(a.id, c.password);
    invalidateAfterCommit(q);
  }

  @DeleteMapping("/me")
  @Transactional
  void delete(
    Principal p,
    @RequestParam(defaultValue = "false") boolean confirm,
    HttpServletRequest q
  ) {
    check(confirm);
    long id = uid(p, db);
    db.update("delete from spring_session where principal_name=?", p.getName());
    db.update("delete from group_invitations where uid=?", id);
    db.update("update group_members set mobile=null where mobile is not null and gid in (select id from expense_groups where owner=?)",id);
    if (
      db.queryForObject(
        "select count(*) from group_members where uid=?",
        Integer.class,
        id
      ) > 0
    ) {
      db.update(
        "update expense_groups g set owner=(select min(m.uid) from group_members m join users u on u.id=m.uid where m.gid=g.id and m.uid<>? and u.password<>'!') where owner=? and exists(select from group_members m join users u on u.id=m.uid where m.gid=g.id and m.uid<>? and u.password<>'!')",
        id,
        id,
        id
      );
      for (String table : List.of(
        "tokens",
        "transactions",
        "budgets",
        "saving_goals",
        "notifications",
        "ai_insights",
        "idempotency_keys"
      ))
        db.update("delete from " + table + " where uid=?", id);
      db.update(
        "update users set email=?,password='!',name='Deleted member',verified=false,notify=false where id=?",
        UUID.randomUUID() + "@deleted.invalid",
        id
      );
    } else db.update("delete from users where id=?", id);
    invalidateAfterCommit(q);
  }

  private void invalidateAfterCommit(HttpServletRequest request) {
    var session = request.getSession(false);
    if (
      session != null
    ) org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
      new org.springframework.transaction.support.TransactionSynchronization() {
        @Override
        public void afterCommit() {
          session.invalidate();
        }
      }
    );
  }

  @GetMapping("/export")
  Object export(Principal p) {
    long id = uid(p, db);
    var out = new LinkedHashMap<String, Object>();
    out.put("profile", me(p));
    for (String table : List.of(
      "transactions",
      "budgets",
      "saving_goals",
      "recurring_transactions",
      "notifications",
      "ai_insights",
      "expense_shares",
      "group_members",
      "audit_events"
    ))
      out.put(
        table,
        db.queryForList("select * from " + table + " where uid=?", id)
      );
    for (String table : List.of("group_expenses", "settlements"))
      out.put(
        table,
        db.queryForList(
          "select * from " +
            table +
            " where gid in(select gid from group_members where uid=?)",
          id
        )
      );
    return out;
  }
}
