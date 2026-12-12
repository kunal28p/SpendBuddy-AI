import { paise, today } from "./core";

// No source strings, filenames, narration, balances or identifiers in this type.
export type BankRow = {
  line: number;
  day: string;
  kind: "Income" | "Expense";
  amount: number;
  occurrence: number;
};
function csv(text: string, delimiter: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false,
    closed = false;
  const invalid = () => {
    throw Error(
      "Invalid CSV quoting or table size. Export a smaller UTF-8 CSV.",
    );
  };
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? "\n";
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else field += c;
    } else if (c === delimiter || c === "\n" || c === "\r") {
      row.push(field.trim());
      field = "";
      closed = false;
      if (row.length > 100) invalid();
      if (c !== delimiter) {
        if (row.some(Boolean)) rows.push(row);
        if (rows.length > 600) invalid();
        row = [];
        if (c === "\r" && text[i + 1] === "\n") i++;
      }
    } else if (c === '"' && !field) {
      quoted = true;
    } else if (closed && !/\s/.test(c)) invalid();
    else field += c;
  }
  if (quoted) invalid();
  return rows;
}
function date(s: string) {
  const iso = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s);
  const local = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/.exec(s);
  if (!iso && !local) throw Error();
  const value = iso
    ? s
    : [
        local![3].padStart(4, "20"),
        local![2].padStart(2, "0"),
        local![1].padStart(2, "0"),
      ].join("-");
  if (
    value < "1900-01-01" ||
    value > today() ||
    new Date(value + "T00:00:00Z").toISOString().slice(0, 10) !== value
  )
    throw Error();
  return value;
}
function amount(s: string) {
  if (!s || s === "-") return 0;
  const v = s.replace(/^(?:₹|INR|Rs\.?)\s*/i, "");
  if (
    !/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(
      v,
    )
  )
    throw Error();
  const n = paise(v.replaceAll(",", ""));
  if (n > 100000000000) throw Error();
  return n;
}
export function readStatement(input: string) {
  if (!input || input.length > 1000000 || input.includes("\0"))
    throw Error("Choose a UTF-8 CSV up to 1 MB.");
  const text = input.replace(/^\uFEFF/, "");
  for (const delimiter of [",", "\t", ";"]) {
    let table: string[][];
    try {
      table = csv(text, delimiter);
    } catch {
      continue;
    }
    for (let i = 0; i < Math.min(table.length, 50); i++) {
      const h = table[i].map((s) =>
        s
          .toLowerCase()
          .replace(/[^a-z]/g, "")
          .replace(/(?:inr|rs)$/, ""),
      );
      const find = (re: RegExp) => h.findIndex((k) => re.test(k));
      const day = find(
        /^(?:date|txndate|transactiondate|postingdate|trandate)$/,
      );
      const debit = find(
        /^(?:debit|withdrawal|withdrawals|dr)(?:amt|amount)?$/,
      );
      const credit = find(/^(?:credit|deposit|deposits|cr)(?:amt|amount)?$/);
      const single = find(/^(?:transactionamount|amount|txnamount|amt)$/);
      const type = find(
        /^(?:drcr|crdr|debitcredit|creditdebit|transactiontype|type|dc)$/,
      );
      if (
        day < 0 ||
        !(
          (debit >= 0 && credit >= 0) ||
          (single >= 0 && debit < 0 && credit < 0)
        )
      )
        continue;
      if (h.some((k) => /currency|usd|eur|gbp/.test(k)))
        throw Error(
          "Use an INR-only statement without foreign currency columns.",
        );
      const rows: BankRow[] = [],
        rejected: number[] = [],
        counts = new Map<string, number>();
      if (table.length - i - 1 > 500)
        throw Error("Choose a smaller date range. Max 500 statement rows.");
      for (let j = i + 1; j < table.length; j++) {
        const r = table[j];
        try {
          if (r.length !== h.length) throw Error();
          const d = date(r[day]);
          let n: number;
          if (debit >= 0) {
            const out = amount(r[debit]),
              into = amount(r[credit]);
            if (Boolean(out) === Boolean(into)) throw Error();
            n = into - out;
          } else {
            const raw = r[single];
            const direction =
              type >= 0 ? r[type].toLowerCase().replace(/\./g, "") : "";
            const sign = /^(?:dr|d|debit|withdrawal)$/.test(direction)
              ? -1
              : /^(?:cr|c|credit|deposit)$/.test(direction)
                ? 1
                : 0;
            if (
              (type >= 0 && !sign) ||
              (sign === 1 && raw.startsWith("-")) ||
              (sign === -1 && raw.startsWith("+"))
            )
              throw Error();
            n =
              (sign || (raw.startsWith("-") ? -1 : 1)) *
              amount(raw.replace(/^[+-]\s*/, ""));
            if (!n) throw Error();
          }
          const k = d + ":" + n,
            occurrence = (counts.get(k) ?? 0) + 1;
          counts.set(k, occurrence);
          rows.push({
            line: j - i,
            day: d,
            amount: Math.abs(n),
            kind: n < 0 ? "Expense" : "Income",
            occurrence,
          });
        } catch {
          rejected.push(j - i);
        }
      }
      if (!rows.length)
        throw Error(
          "No valid transactions. Check date format, INR amounts and debit/credit columns.",
        );
      return { rows, rejected, signed: debit < 0 && type < 0 };
    }
  }
  throw Error(
    "Expected Date and Debit/Credit or Amount columns in a bank CSV.",
  );
}
export function bankEntry(row: BankRow, category: string) {
  return {
    request: crypto.randomUUID(),
    day: row.day,
    time: "00:00",
    amount: row.amount,
    kind: row.kind,
    title:
      (row.kind === "Income" ? "Bank credit" : "Bank debit") +
      (row.occurrence > 1 ? " #" + row.occurrence : ""),
    method: "Other",
    category,
    notes: "",
    priority: "Unclassified",
    monthly: false,
  };
}
