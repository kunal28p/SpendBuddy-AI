import { it, expect } from "vitest";
import { readStatement, bankEntry } from "./statement";

it("keeps only normalized fields from an Indian statement with private metadata", () => {
  const text =
    'Account,000123456789\nDate,Narration,Chq./Ref.No.,Withdrawal Amt.,Deposit Amt.,Closing Balance\n03/04/25,"UPI/secret@bank, NAME\nprivate",99999,"1,23,456.78",,650000\n04/04/25,NAME,8888,,500,650500';
  const result = readStatement(text);
  expect(result.rows).toEqual([
    {
      line: 1,
      day: "2025-04-03",
      amount: 12345678,
      kind: "Expense",
      occurrence: 1,
    },
    {
      line: 2,
      day: "2025-04-04",
      amount: 50000,
      kind: "Income",
      occurrence: 1,
    },
  ]);
  const entry = bankEntry(result.rows[0], "Education");
  expect(entry.title).toBe("Bank debit");
  expect(JSON.stringify(entry)).not.toMatch(
    /secret|NAME|private|650000|000123456789/,
  );
});
it("uses exact paise and rejects malformed directions, future dates and overprecision", () => {
  const result = readStatement(
    "Txn Date;Amount (INR);Dr/Cr\n01-01-2025;0.01;DR\n2025-02-29;20;CR\n2099-03-01;10;DR\n2025-03-01;1.001;CR\n2025-03-01;-22;CR\n2025-03-01;25;unknown",
  );
  expect(result.rows[0].amount).toBe(1);
  expect(result.rejected).toEqual([2, 3, 4, 5, 6]);
});
it("flags repeats and ambiguous amounts", () => {
  const result = readStatement(
    "Date,Debit,Credit\n2025-02-01,45,0\n2025-02-01,45,\n2025-02-01,45,66\n2025-02-01,0,0",
  );
  expect(result.rows[1].occurrence).toBe(2);
  expect(result.rejected).toEqual([3, 4]);
});
it("supports signed amounts and rejects unknown headers without echoing data", () => {
  expect(
    readStatement("Date\tAmount\n2025-02-01\t-5.10\n2025-02-02\t10").rows.map(
      (r) => r.kind,
    ),
  ).toEqual(["Expense", "Income"]);
  expect(() => readStatement("Name,Account\nprivate,99999")).toThrow(
    /Expected Date/,
  );
  expect(() => readStatement('Date,Amount\n2025-02-01,"15')).toThrow();
});
