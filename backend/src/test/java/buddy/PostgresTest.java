package buddy;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.junit.jupiter.*;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
@Transactional
class PostgresTest {

  @Container
  static PostgreSQLContainer postgres = new PostgreSQLContainer(
    "postgres:18-alpine"
  );

  @DynamicPropertySource
  static void configure(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", postgres::getJdbcUrl);
    registry.add("spring.datasource.username", postgres::getUsername);
    registry.add("spring.datasource.password", postgres::getPassword);
  }

  @Autowired
  Users users;

  @Autowired
  Finance finance;

  @Autowired
  JdbcTemplate db;

  @Test
  void migrationLedgerAndOwnership() {
    Account a = new Account();
    a.name = "Test";
    a.email = "test@example.test";
    a.password = "!";
    users.saveAndFlush(a);
    var e = new Finance.Entry(
      UUID.randomUUID(),
      "Expense",
      105,
      App.today(),
      LocalTime.NOON,
      "Other",
      "Cash",
      "Lunch",
      "",
      "Essential",
      false
    );
    long id = finance.add(() -> a.email, e);
    assertEquals(
      105L,
      db.queryForObject(
        "select spent from ledger where uid=?",
        Long.class,
        a.id
      )
    );
    Account b = new Account();
    b.email = "other@example.test";
    b.name = "Other";
    b.password = "!";
    users.saveAndFlush(b);
    assertThrows(IllegalArgumentException.class, () ->
      finance.delete(() -> b.email, id)
    );
  }
}
