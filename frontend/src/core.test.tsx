// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { render, fireEvent, screen, waitFor } from "@testing-library/react";
import { paise, decimal, Form, Field, api } from "./core";
import { csvCell, parseCsv } from "./pages/Transactions";
it("converts exact paise without binary fractional operations", () => {
  expect(paise("102.05")).toBe(10205);
  expect(decimal(-31)).toBe("-0.31");
  for (const v of ["-1", "1.001", "1e3", "NaN", ""])
    expect(() => paise(v)).toThrow();
});
it("rejects malformed CSV and escapes spreadsheet formulas", () => {
  expect(csvCell("  =1+1")).toBe('"\'  =1+1"');
  expect(() => parseCsv("bad")).toThrow();
  const [row] = parseCsv(
    'day,time,kind,amount,title,category,method,priority,notes\n2026-01-01,10:00,Expense,20.05,"meal, lunch",Other,Cash,Essential,',
  );
  expect(row.amount).toBe(2005);
  expect(row.title).toBe("meal, lunch");
});
it("submits a labelled required field and releases submit after success", async () => {
  const submit = vi.fn(async () => {});
  render(
    <Form submit={submit}>
      <Field name="amount" />
    </Form>,
  );
  const input = screen.getByLabelText("amount") as HTMLInputElement;
  expect(input.checkValidity()).toBe(false);
  fireEvent.change(input, { target: { value: "20" } });
  fireEvent.click(screen.getByText("Save"));
  await waitFor(() => expect(submit).toHaveBeenCalledWith({ amount: "20" }));
  await waitFor(() => expect(input.value).toBe(""));
});
it("fetches the session CSRF token for writes", async () => {
  const fn = vi
    .fn()
    .mockResolvedValueOnce(new Response('{"token":"test"}'))
    .mockResolvedValueOnce(new Response("42"));
  vi.stubGlobal("fetch", fn);
  try {
    expect(await api("/groups", { name: "flat" })).toBe(42);
    expect(fn.mock.calls[1][1].headers["X-CSRF-TOKEN"]).toBe("test");
  } finally {
    vi.unstubAllGlobals();
  }
});
