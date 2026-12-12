package buddy;

import java.math.BigInteger;
import java.util.*;

final class Split {

  static Map<Long, Long> calculate(
    long total,
    String mode,
    Map<Long, Long> parts
  ) {
    if (
      total <= 0 || parts.isEmpty() || parts.size() > 100
    ) throw new IllegalArgumentException();
    var weights = new TreeMap<Long, Long>();
    parts.forEach((id, n) -> {
      if (
        n == null || n < 0 || n > 100000000000L
      ) throw new IllegalArgumentException();
      weights.put(id, mode.equals("Equal") ? 1L : n);
    });
    long sum = weights.values().stream().mapToLong(Long::longValue).sum();
    if (
      sum == 0 ||
      !switch (mode) {
        case "Equal", "Shares" -> true;
        case "Exact" -> sum == total;
        case "Percentage" -> sum == 10000;
        default -> false;
      }
    ) throw new IllegalArgumentException();
    var result = new TreeMap<Long, Long>();
    var remainder = new TreeMap<Long, Long>();
    long left = total;
    for (var e : weights.entrySet()) {
      var qr = BigInteger.valueOf(total)
        .multiply(BigInteger.valueOf(e.getValue()))
        .divideAndRemainder(BigInteger.valueOf(sum));
      result.put(e.getKey(), qr[0].longValueExact());
      left -= qr[0].longValueExact();
      remainder.put(e.getKey(), qr[1].longValueExact());
    }
    remainder
      .keySet()
      .stream()
      .sorted(Comparator.<Long>comparingLong(remainder::get).reversed())
      .limit(left)
      .forEach(id -> result.merge(id, 1L, Long::sum));
    return result;
  }

  record Payment(long debtor, long creditor, long amount) {}

  static List<Payment> simplify(Map<Long, Long> balances) {
    var b = new TreeMap<>(balances);
    var out = new ArrayList<Payment>();
    while (!b.isEmpty()) {
      var d = Collections.min(b.entrySet(), Map.Entry.comparingByValue());
      var c = Collections.max(b.entrySet(), Map.Entry.comparingByValue());
      long n = Math.min(-d.getValue(), c.getValue());
      if (n <= 0) break;
      out.add(new Payment(d.getKey(), c.getKey(), n));
      d.setValue(d.getValue() + n);
      c.setValue(c.getValue() - n);
    }
    return out;
  }
}
