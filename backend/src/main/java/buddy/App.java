package buddy;

import static buddy.App.*;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.time.*;
import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.filter.OncePerRequestFilter;

@SpringBootApplication
@EnableScheduling
public class App {

  public static void main(String[] args) {
    SpringApplication.run(App.class, args);
  }

  static LocalDate today() {
    return LocalDate.now(ZoneId.of("Asia/Kolkata"));
  }

  static void check(boolean ok) {
    if (!ok) throw new IllegalArgumentException();
  }

  static long uid(Principal p, JdbcTemplate db) {
    return db.queryForObject(
      "select id from users where email=?",
      Long.class,
      p.getName()
    );
  }

  @Bean
  BCryptPasswordEncoder encoder() {
    return new BCryptPasswordEncoder(12);
  }

  @Bean
  UserDetailsService accountLookup(Users users) {
    return email -> {
      var a = users
        .findByEmail(email.toLowerCase(Locale.ROOT))
        .orElseThrow(() -> new UsernameNotFoundException("Unavailable"));
      return User.withUsername(a.email)
        .password(a.password)
        .roles("USER")
        .build();
    };
  }

  @Bean
  SecurityFilterChain security(
    HttpSecurity http,
    StringRedisTemplate redis,
    @org.springframework.beans.factory.annotation.Value(
      "${limits.redis:false}"
    ) boolean distributed
  ) throws Exception {
    String base = "/api/v1/";
    return http
      .authorizeHttpRequests(a ->
        a
          .requestMatchers(
            base + "csrf",
            base + "register",
            base + "token",
            base + "redeem",
            "/actuator/health",
            "/swagger-ui/**",
            "/v3/api-docs/**"
          )
          .permitAll()
          .anyRequest()
          .authenticated()
      )
      .exceptionHandling(e ->
        e.authenticationEntryPoint((q, r, x) -> r.setStatus(401))
      )
      .formLogin(f ->
        f
          .loginProcessingUrl(base + "login")
          .successHandler((q, r, a) -> r.setStatus(204))
          .failureHandler((q, r, x) -> r.setStatus(401))
      )
      .logout(l ->
        l
          .logoutUrl(base + "logout")
          .logoutSuccessHandler((q, r, a) -> r.setStatus(204))
      )
      .addFilterBefore(
        new OncePerRequestFilter() {
          final Map<String, Integer> local = new HashMap<>();
          long window;

          synchronized int count(String key, long now) {
            if (window != now) {
              local.clear();
              window = now;
            }
            return local.merge(key, 1, Integer::sum);
          }

          protected void doFilterInternal(
            HttpServletRequest q,
            HttpServletResponse r,
            FilterChain chain
          ) throws java.io.IOException, ServletException {
            if (q.getContentLengthLong() > 1048576) {
              r.setStatus(413);
              return;
            }
            String path = q.getRequestURI();
            boolean auth = path.matches(".*/(login|register|token|redeem)$"),
              ai = path.endsWith("/ask") && q.getMethod().equals("POST");
            long now = System.currentTimeMillis() / 60000;
            var context =
              org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
            String key =
              "rate:" +
              now +
              ":" +
              (auth
                ? q.getRemoteAddr()
                : context == null
                  ? q.getRemoteAddr()
                  : Accounts.hash(context.getName())) +
              ":" +
              auth +
              ai;
            long n;
            if (distributed) {
              n = redis.opsForValue().increment(key);
              if (n == 1) redis.expire(key, Duration.ofMinutes(2));
            } else n = count(key, now);
            if (n > (auth ? 15 : ai ? 6 : 300)) {
              r.setStatus(429);
              return;
            }
            chain.doFilter(q, r);
          }
        },
        org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter.class
      )
      .build();
  }
}

@jakarta.persistence.Entity
@jakarta.persistence.Table(name = "users")
class Account {

  @jakarta.persistence.Id
  @jakarta.persistence.GeneratedValue(
    strategy = jakarta.persistence.GenerationType.IDENTITY
  )
  Long id;

  String email, password, name;
}

interface Users
  extends org.springframework.data.jpa.repository.JpaRepository<Account, Long>
{
  Optional<Account> findByEmail(String email);
}

@RestControllerAdvice
class Problems {

  @ExceptionHandler({
    IllegalArgumentException.class,
    org.springframework.dao.DataIntegrityViolationException.class,
    org.springframework.dao.EmptyResultDataAccessException.class,
    org.springframework.web.bind.MethodArgumentNotValidException.class,
  })
  ProblemDetail invalid() {
    return ProblemDetail.forStatusAndDetail(
      HttpStatus.BAD_REQUEST,
      "Check the fields, record access and possible duplicates."
    );
  }

  @ExceptionHandler(org.springframework.mail.MailException.class)
  ProblemDetail mail() {
    return ProblemDetail.forStatusAndDetail(
      HttpStatus.SERVICE_UNAVAILABLE,
      "Email delivery is unavailable."
    );
  }
}
