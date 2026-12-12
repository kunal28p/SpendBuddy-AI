import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { api, cats, client, money, Row } from "../core";
import { bankEntry, readStatement } from "../statement";

export default function Statement() {
  const [preview, setPreview] = useState<ReturnType<typeof readStatement>>();
  const [chosen, choose] = useState(new Set<number>());
  const [categories, setCategories] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  function clear() {
    setPreview(undefined);
    choose(new Set());
    setCategories({});
    say("");
  }
  async function open(file: File) {
    clear();
    setBusy(true);
    try {
      if (!/\.csv$/i.test(file.name) || file.size > 1000000)
        throw Error("Select an INR CSV up to 1 MB.");
      const parsed = readStatement(await file.text());
      setPreview(parsed);
      choose(
        new Set(
          parsed.rows.filter((r) => r.occurrence === 1).map((r) => r.line),
        ),
      );
    } catch (e) {
      say(e instanceof Error ? e.message : "Could not read CSV.");
    } finally {
      setBusy(false);
    }
  }
  async function commit() {
    if (!preview || busy || !chosen.size) return;
    setBusy(true);
    say("");
    try {
      const rows = preview.rows.filter((r) => chosen.has(r.line));
      const days = rows.map((r) => r.day).sort();
      const existing = new Map<string, { known: Set<number>; other: number }>();
      // Compare only with the signed-in user's ledger. Never post the source file.
      for (let page = 0; ; page++) {
        if (page >= 100)
          throw Error(
            "Too much history to compare. Choose a shorter date range.",
          );
        const history: Row[] = await api(
          "/transactions?from=" +
            days[0] +
            "&to=" +
            days.at(-1) +
            "&page=" +
            page,
        );
        if (!history) throw Error("Sign in again.");
        for (const r of history) {
          const k = [r.day, r.kind, r.amount].join("|");
          const match = existing.get(k) ?? {
            known: new Set<number>(),
            other: 0,
          };
          const saved = /^Bank (?:credit|debit)(?: #(\d+))?$/.exec(r.title);
          if (saved) match.known.add(Number(saved[1] ?? 1));
          else match.other++;
          existing.set(k, match);
        }
        if (history.length < 25) break;
      }
      // Assign manual matches to the first still-unmatched occurrences.
      const fresh = preview.rows.filter((r) => {
        const match = existing.get([r.day, r.kind, r.amount].join("|"));
        if (match?.known.has(r.occurrence)) return false;
        if (match && match.other > 0) {
          match.other--;
          return false;
        }
        return chosen.has(r.line);
      });
      if (fresh.length) {
        const entries = fresh.map((r) =>
          bankEntry(r, categories[r.line] ?? "Other"),
        );
        await api("/transactions/import", { entries });
        await client.invalidateQueries();
      }
      clear();
      say(
        "Saved " +
          fresh.length +
          (fresh.length === 1 ? " entry. Skipped " : " entries. Skipped ") +
          (rows.length - fresh.length) +
          (rows.length - fresh.length === 1
            ? " possible duplicate. "
            : " possible duplicates. ") +
          "Adjust the ledger dates to view older entries.",
      );
    } catch (e) {
      say(
        e instanceof Error
          ? e.message
          : "Import interrupted. Check your ledger before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel stack">
      <div className="row">
        <h2 className="flex gap-2 items-center">
          <ShieldCheck />
          Private bank import
        </h2>
        {preview && (
          <button className="soft" disabled={busy} onClick={clear}>
            Discard preview
          </button>
        )}
      </div>
      {!preview && (
        <>
          <label>
            Bank statement CSV
            <input
              type="file"
              accept=".csv"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void open(file);
              }}
            />
          </label>
          <small>
            Up to 500 rows (1 MB only)
          </small>
        </>
      )}
      {preview && (
        <fieldset disabled={busy} className="stack">
          <p>
            Debits count as expenses and credits as income. Deselect transfers
            and refunds if needed. Entries use midnight IST and generic labels.
            Same day, direction and amount are treated as possible duplicates,
            including manual entries.
          </p>
          {preview.signed && (
            <strong>
              Signed amount mode. Positive amounts are income and negative
              amounts are expenses. Check the directions before saving.
            </strong>
          )}
          {!!preview.rejected.length && (
            <strong role="alert">
              Skipped invalid data rows {preview.rejected.join(", ")}. Check the
              statement before proceeding.
            </strong>
          )}
          {preview.rows.some((r) => r.occurrence > 1) && (
            <strong>
              Repeated amounts are unchecked by default. Select them only for
              separate payments.
            </strong>
          )}
          <div className="row">
            <b>
              {chosen.size} of {preview.rows.length} selected
            </b>
            <button
              type="button"
              className="soft"
              onClick={() =>
                choose(
                  new Set(chosen.size ? [] : preview.rows.map((r) => r.line)),
                )
              }
            >
              {chosen.size ? "Clear selection" : "Select all"}
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {preview.rows.map((r) => (
              <div className="row line" key={r.line}>
                <label className="row">
                  <input
                    type="checkbox"
                    checked={chosen.has(r.line)}
                    onChange={(e) => {
                      const next = new Set(chosen);
                      if (e.target.checked) next.add(r.line);
                      else next.delete(r.line);
                      choose(next);
                    }}
                  />
                  {r.day} · {r.kind} · {money(r.amount)}{" "}
                  {r.occurrence > 1 ? "(repeat " + r.occurrence + ")" : ""}
                </label>
                <select
                  aria-label={"Category for row " + r.line}
                  value={categories[r.line] ?? "Other"}
                  onChange={(e) =>
                    setCategories({ ...categories, [r.line]: e.target.value })
                  }
                >
                  {cats.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <button disabled={!chosen.size || busy} onClick={commit}>
            {busy ? "Checking ledger…" : "Save selected entries"}
          </button>
        </fieldset>
      )}
      {message && <strong role="status">{message}</strong>}
    </section>
  );
}
