package buddy;

import static org.junit.jupiter.api.Assertions.*;

import java.util.*;
import org.junit.jupiter.api.Test;

class SplitTest {

  @Test
  void equalRemainder() {
    assertEquals(
      Map.of(1L, 34L, 2L, 33L, 3L, 33L),
      Split.calculate(100, "Equal", Map.of(1L, 1L, 2L, 1L, 3L, 1L))
    );
  }

  @Test
  void percentages() {
    assertEquals(
      67L,
      Split.calculate(101, "Percentage", Map.of(1L, 3333L, 2L, 6667L)).get(2L)
    );
  }

  @Test
  void rejectBadTotals() {
    for (var m : List.of("Exact", "Percentage", "Invalid"))
      assertThrows(IllegalArgumentException.class, () ->
        Split.calculate(99, m, Map.of(1L, 100L))
      );
  }

  @Test
  void weightedConservation() {
    for (long n = 1; n < 500; n++) {
      var x = Split.calculate(n, "Shares", Map.of(1L, 0L, 2L, 2L, 3L, 7L));
      assertEquals(0L, x.get(1L));
      assertEquals(n, x.values().stream().mapToLong(Long::longValue).sum());
    }
  }

  @Test
  void simplify() {
    assertEquals(
      List.of(new Split.Payment(1, 2, 60), new Split.Payment(1, 3, 40)),
      Split.simplify(Map.of(1L, -100L, 2L, 60L, 3L, 40L))
    );
  }
}
