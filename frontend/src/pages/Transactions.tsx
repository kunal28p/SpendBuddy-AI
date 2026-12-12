import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  api,
  useData,
  Field,
  Form,
  Row,
  Action,
  paise,
  money,
  decimal,
  cats,
  methods,
  priorities,
  save,
  today,
  month,
  Loading,
  download,
  flash,
} from "../core";
const headers = [
  "day",
  "time",
  "kind",
  "amount",
  "title",
  "category",
  "method",
  "priority",
  "notes",
];
export function csvCell(v: string) {
  return (
    '"' +
    v
      .replace(/[\r\n]+/g, " ")
      .replace(/^([\s]*[=+@-])/, "'$1")
      .replaceAll('"', '""') +
    '"'
  );
}
export function parseCsv(text: string): Row[] {
  const lines = text
    .trim()
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  if (
    lines.shift() !== headers.join(",") ||
    !lines.length ||
    lines.length > 500
  )
    throw Error("Use the exported CSV header and 1–500 rows.");
  return lines.map((line, i) => {
    const values = Array.from(
      (line + ",").matchAll(/(?:"((?:[^"]|"")*)"|([^",]*)),/g),
    );
    if (
      values.length !== headers.length ||
      values.map((m) => m[0]).join("") !== line + ","
    )
      throw Error("Malformed CSV row " + (i + 2));
    const r = Object.fromEntries(
      headers.map((k, j) => [
        k,
        values[j][1]?.replaceAll('""', '"') ?? values[j][2],
      ]),
    );
    return {
      ...r,
      amount: paise(r.amount),
      request: crypto.randomUUID(),
      monthly: false,
    };
  });
}
function Editor({ entry: e }: { entry?: Row }) {
  const go = useNavigate(),
    [id] = useState(() => e?.request ?? crypto.randomUUID()),
    [category, set] = useState(e?.category ?? "Other"),
    [manual, override] = useState(!!e);
  const clock = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  return (
    <div className="panel stack">
      <div className="row">
        <h2>{e ? "Edit transaction" : "New transaction"}</h2>
        <Link to="/transactions">Cancel</Link>
      </div>
      <Form
        label="Save transaction"
        submit={async (f) => {
          await save(
            "/transactions" + (e ? "/" + e.id : ""),
            {
              ...f,
              request: id,
              amount: paise(f.amount),
              monthly: !!f.monthly,
            },
            e ? "PUT" : "POST",
          );
          go("/transactions");
        }}
      >
        <div className="grid2">
          <Field name="kind" options={["Expense", "Income"]} value={e?.kind} />
          <Field
            name="amount"
            label="Amount in ₹"
            value={e && decimal(e.amount)}
          />
          <label>
            Description
            <input
              name="title"
              defaultValue={e?.title}
              required
              maxLength={120}
              onChange={(a) => {
                if (!manual) {
                  const s = a.target.value.toLowerCase();
                  set(
                    /meal|snack|food|tea|lunch|pizza|canteen/.test(s)
                      ? cats[0]
                      : /hostel|rent/.test(s)
                        ? cats[1]
                        : /bus|taxi|metro|auto/.test(s)
                          ? cats[2]
                          : /book|course/.test(s)
                            ? cats[4]
                            : "Other",
                  );
                }
              }}
            />
          </label>
          <label>
            Category
            <select
              name="category"
              value={category}
              onChange={(a) => {
                override(true);
                set(a.target.value);
              }}
            >
              {cats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <Field
            name="day"
            type="date"
            value={e?.day ?? today()}
            max={today()}
          />
          <Field
            name="time"
            label="Time (IST)"
            type="time"
            value={e?.at_time ?? clock}
          />
          <Field name="method" options={methods} value={e?.method} />
          <Field name="priority" options={priorities} value={e?.priority} />
        </div>
        <Field name="notes" optional value={e?.notes} />
        <label className="row">
          Repeat monthly
          <input type="checkbox" name="monthly" defaultChecked={e?.monthly} />
        </label>
      </Form>
    </div>
  );
}
import Statement from "./Statement";
export default function Transactions() {
  const path = useLocation(),
    [filter, set] = useState({
      from: month,
      to: today(),
      search: "",
      category: "",
      method: "",
      sort: "new",
    }),
    [page, turn] = useState(0);
  const url = "/transactions?" + new URLSearchParams(filter);
  const q = useData<Row[]>(url + "&page=" + page);
  if (path.pathname.endsWith("/new") || path.state?.entry)
    return <Editor entry={path.state?.entry} />;
  return (
    <div className="stack">
      <Statement />
      <div className="panel">
        <Form
          label="Apply filters"
          submit={async (f) => {
            set(f as typeof filter);
            turn(0);
          }}
        >
          <div className="grid3">
            <Field name="from" type="date" value={filter.from} />
            <Field name="to" type="date" value={filter.to} />
            <Field name="search" optional value={filter.search} />
            <Field
              name="category"
              options={["", ...cats]}
              optional
              value={filter.category}
            />
            <Field
              name="method"
              options={["", ...methods]}
              optional
              value={filter.method}
            />
            <Field
              name="sort"
              options={["new", "old", "amount"]}
              value={filter.sort}
            />
          </div>
        </Form>
      </div>
      <div className="panel">
        <div className="row">
          <h2>Personal ledger</h2>
          <Action
            run={async () => {
              let lines = [headers.join(",")];
              for (let i = 0; ; i++) {
                const rows: Row[] = await api(url + "&page=" + i);
                for (const r of rows)
                  lines.push(
                    headers
                      .map((h) =>
                        csvCell(
                          h === "amount"
                            ? decimal(r.amount)
                            : h === "time"
                              ? r.at_time
                              : (r[h] ?? ""),
                        ),
                      )
                      .join(","),
                  );
                if (rows.length < 25) break;
              }
              download("ledger.csv", lines.join("\r\n"));
            }}
          >
            Export CSV
          </Action>
        </div>
        {!q.data ? (
          <Loading error={q.error} />
        ) : q.data.length ? (
          q.data.map((r) => (
            <div key={r.id} className="row line">
              <div className="flex-1 min-w-32">
                <strong>{r.title}</strong>
                <p>
                  {r.day} · {r.category} · {r.method}
                </p>
                <small>{r.notes}</small>
              </div>
              <b>
                {r.kind === "Income" ? "+" : "−"}
                {money(r.amount)}
              </b>
              <Link to="/transactions/edit" state={{ entry: r }}>
                Edit
              </Link>
              <Action
                run={async () => {
                  if (confirm("Delete this entry and its recurring rule?"))
                    await save("/transactions/" + r.id, undefined, "DELETE");
                }}
              >
                Delete
              </Action>
            </div>
          ))
        ) : (
          <p>No entries match this range.</p>
        )}
        <div className="row mt-4">
          <button disabled={!page} onClick={() => turn(page - 1)}>
            Previous
          </button>
          Page {page + 1}
          <button
            disabled={q.data?.length !== 25}
            onClick={() => turn(page + 1)}
          >
            Next
          </button>
        </div>
      </div>
      <div className="panel stack">
        <h2>Import CSV</h2>
        <small>
          {headers.join(",")} · INR, one line per entry, up to 500 rows
        </small>
        <input
          aria-label="Import CSV"
          type="file"
          accept=".csv"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            try {
              if (file.size > 250000) throw Error("File limit is 250 KB");
              const entries = parseCsv(await file.text());
              if (confirm("Import " + entries.length + " transactions?"))
                await save("/transactions/import", { entries });
            } catch (e) {
              flash((e as Error).message);
            }
          }}
        />
      </div>
    </div>
  );
}
