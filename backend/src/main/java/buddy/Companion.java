package buddy;

import static buddy.App.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.Future;
import org.springframework.ai.ollama.OllamaChatModel;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api/v1")
class Companion {

  final JdbcTemplate db;
  final Finance finance;
  final OllamaChatModel model;
  final ObjectMapper json;
  final ThreadPoolExecutor pool = new ThreadPoolExecutor(
    1,
    1,
    20,
    TimeUnit.SECONDS,
    new ArrayBlockingQueue<>(3),
    Thread.ofPlatform().daemon().factory(),
    new ThreadPoolExecutor.AbortPolicy()
  );
  final Map<String, String> cache = Collections.synchronizedMap(
    new LinkedHashMap<>() {
      protected boolean removeEldestEntry(Map.Entry<String, String> e) {
        return size() > 300;
      }
    }
  );
  final Map<Long, Future<?>> running = new ConcurrentHashMap<>();

  Companion(
    JdbcTemplate db,
    Finance finance,
    OllamaChatModel model,
    ObjectMapper json
  ) {
    this.db = db;
    this.finance = finance;
    this.model = model;
    this.json = json;
  }

  record Question(@NotBlank @Size(max = 400) String question) {}

  static final Map<String, String> tips = Map.of(
    "review",
    "Check subscription renewals and cancel unused extras.",
    "pause",
    "Try a day without optional purchases. Keep meals and essentials in your plan.",
    "plan",
    "Reserve rent, meals and upcoming bills before setting an optional spending limit."
  );

  @DeleteMapping("/ask")
  void cancel(Principal p) {
    var f = running.remove(uid(p, db));
    if (f != null) f.cancel(true);
  }

  String select(long u, String data) {
    String key = Accounts.hash(u + data);
    String hit = cache.get(key);
    if (hit != null) return hit;
    Future<String> f = null;
    try {
      f = pool.submit(() ->
        model.call(
          "Select one student tip for this intent and verified summary in paise. Return only JSON {\"tip\":\"plan\"} or replace plan with pause or review. " +
            data
        )
      );
      if (
        running.putIfAbsent(u, f) != null
      ) throw new RejectedExecutionException();
      var answer = json
        .reader()
        .with(
          tools.jackson.databind.DeserializationFeature.FAIL_ON_TRAILING_TOKENS
        )
        .readTree(f.get(8, TimeUnit.SECONDS));
      if (answer.size() == 1 && tips.containsKey(answer.path("tip").asText())) {
        String tip = answer.path("tip").asText();
        cache.put(key, tip);
        return tip;
      }
    } catch (Exception unavailable) {
      if (f != null) f.cancel(true);
    } finally {
      if (f != null) running.remove(u, f);
    }
    return null;
  }

  @PostMapping("/ask")
  Object ask(Principal p, @Valid @RequestBody Question q) throws Exception {
    long u = uid(p, db);
    var d = today();
    var first = d.withDayOfMonth(1);
    int left = d.lengthOfMonth() - d.getDayOfMonth() + 1;
    var stats = db.queryForMap(
      """
      select coalesce(sum(spent) filter(where day>=?),0)::bigint as "month",
      coalesce(sum(spent) filter(where day=?),0)::bigint as "today",
      coalesce(sum(spent) filter(where day>=?),0)::bigint as "week",
      coalesce(sum(spent) filter(where day<? and day>=?),0)::bigint as "previous",
      coalesce(sum(spent) filter(where priority='Optional' and day>=?),0)::bigint as "optional",
      count(*) filter(where priority='Optional' and spent>0 and day>=?) purchases,
      coalesce(sum(spent) filter(where day>=?),0)::bigint as "rolling",
      count(distinct day) filter(where day>=? and spent>0) active from ledger where uid=? and day between ? and ?
      """,
      first,
      d,
      d.minusDays(6),
      d.minusDays(6),
      d.minusDays(13),
      first,
      first,
      d.minusDays(27),
      d.minusDays(27),
      u,
      first.isBefore(d.minusDays(27)) ? first : d.minusDays(27),
      d
    );
    var categories = db.queryForList(
      "select category,sum(spent) amount from ledger where uid=? and day between ? and ? group by category having sum(spent)>0 order by amount desc",
      u,
      first,
      d
    );
    var bills = db.queryForObject(
      "select coalesce(sum(amount),0) from transactions t join recurring_transactions r on t.id=r.template where t.uid=? and due<=? and kind='Expense' and priority='Essential'",
      Long.class,
      u,
      d.withDayOfMonth(d.lengthOfMonth())
    );
    var values = new LinkedHashMap<String, Object>();
    values.put("Today", stats.get("today"));
    values.put("Last seven days", stats.get("week"));
    values.put("Previous seven days", stats.get("previous"));
    values.put("Month to date", stats.get("month"));
    values.put("Optional this month", stats.get("optional"));
    String question = q.question.toLowerCase(Locale.ROOT);
    for (var b : finance.limits(u))
      if (b.get("period").equals("Monthly") && b.get("category").equals("")) {
        long remaining = (Long) b.get("amount") - (Long) b.get("used");
        values.put("Budget left", remaining);
        values.put(
          "Daily guide after essential bills",
          Math.max(0, remaining - bills) / left
        );
        var price = java.util.regex.Pattern.compile(
          "\\b[0-9]{1,8}(?:\\.[0-9]{1,2})?\\b"
        ).matcher(question);
        if (question.contains("afford") && price.find()) values.put(
          "After purchase and essential bills",
          remaining -
            bills -
            new java.math.BigDecimal(price.group())
              .movePointRight(2)
              .longValueExact()
        );
      }
    if ((Long) stats.get("active") >= 7) values.put(
      "Next month estimate from 28 days",
      ((Long) stats.get("rolling") * d.plusMonths(1).lengthOfMonth()) / 28
    );
    for (var c : categories)
      values.put((String) c.get("category"), c.get("amount"));
    var unusual = db.queryForList(
      "select category,amount from transactions where uid=? and day between ? and ? and kind='Expense' and amount>(select avg(amount)*2 from transactions where uid=? and kind='Expense' and day between ? and ?) order by amount desc limit 3",
      u,
      first,
      d,
      u,
      d.minusDays(27),
      d
    );
    String intent = question.contains("subscription")
      ? "review"
      : question.contains("optional") || question.contains("reduce")
        ? "pause"
        : "plan";
    var increases = db.queryForList(
      """
      select category, sum(case when day>=? then spent else -spent end) as delta
      from ledger where uid=? and day between ? and ? group by category
      having sum(case when day>=? then spent else -spent end)>0 order by delta desc limit 3
      """,
      d.minusDays(6),
      u,
      d.minusDays(13),
      d,
      d.minusDays(6)
    );
    var subscriptions = db.queryForList(
      "select t.title,t.amount,r.due::text due from recurring_transactions r join transactions t on t.id=r.template where r.uid=? and t.kind='Expense' and t.category='Subscriptions' order by due",
      u
    );
    values.put(
      "Weekly change",
      (Long) stats.get("week") - (Long) stats.get("previous")
    );
    if ((Long) stats.get("optional") > 0) values.put(
      "Optional savings at a 10% reduction",
      (Long) stats.get("optional") / 10
    );
    String tip = select(
      u,
      json.writeValueAsString(List.of(intent, values, stats.get("purchases")))
    );
    return Map.of(
      "increases",
      increases,
      "subscriptions",
      subscriptions,
      "source",
      tip != null ? "Ollama" : "Offline rules",
      "tip",
      tips.get(tip == null ? intent : tip),
      "values",
      values,
      "unusual",
      unusual,
      "optionalCount",
      stats.get("purchases"),
      "debts",
      db.queryForList(
        "select b.name,b.balance,g.name team from balances b join expense_groups g on g.id=b.gid join balances mine on mine.gid=b.gid where mine.uid=? and mine.balance>0 and b.balance<0",
        u
      )
    );
  }

  @Transactional
  @org.springframework.scheduling.annotation.Scheduled(
    cron = "0 0 19 * * *",
    zone = "Asia/Kolkata"
  )
  public void daily() {
    var d = today();
    for (int days : d.getDayOfWeek() == DayOfWeek.SUNDAY
      ? new int[] { 1, 7 }
      : new int[] { 1 }) {
      db.update(
        """
        insert into notifications(uid,message,event) select uid,?||sum(spent)::text||' paise spent',? from ledger join users on users.id=uid where notify and day between ? and ? group by uid on conflict do nothing
        """,
        days == 7 ? "Week · " : "Today · ",
        "insight-" + d + "-" + days,
        d.minusDays(days - 1),
        d
      );
    }
    db.update(
      "insert into ai_insights select uid,?,message from notifications where event=? on conflict do nothing",
      d,
      "insight-" + d + "-1"
    );
  }
}
