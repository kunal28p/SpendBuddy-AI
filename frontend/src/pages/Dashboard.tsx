import { useState } from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Link } from "react-router-dom";
import { useData, Row, Loading, money, month, today } from "../core";
import { Limits } from "./Plans";
const colors = [
  "#059669",
  "#3687cf",
  "#ed9d41",
  "#7568b4",
  "#de6475",
  "#0ea5a8",
];
function bucket(rows: Row[], key: (r: Row) => string) {
  const out: Record<string, Row> = {};
  for (const r of rows) {
    const k = key(r);
    const b = (out[k] ??= { label: k, spent: 0, income: 0 });
    b.spent += r.spent;
    b.income += r.income;
  }
  return Object.values(out);
}
function Plot({
  title,
  items,
  compare = false,
  pie = false,
}: {
  title: string;
  items: Row[];
  compare?: boolean;
  pie?: boolean;
}) {
  const data = pie ? items.filter((i) => i.spent) : items;
  return (
    <div className="panel">
      <h2>{title}</h2>
      {!data.length ? (
        <p>Add transactions to see a breakdown.</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={225}>
            {pie ? (
              <PieChart>
                <Pie
                  data={data}
                  dataKey="spent"
                  nameKey="label"
                  innerRadius="55%"
                  outerRadius="90%"
                >
                  {data.map((r, i) => (
                    <Cell key={r.label} fill={colors[i % colors.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => money(Number(v))} />
              </PieChart>
            ) : (
              <BarChart data={data}>
                <CartesianGrid vertical={false} strokeOpacity={0.15} />
                <XAxis dataKey="label" fontSize={11} />
                <YAxis
                  tickFormatter={(v) => money(Math.round(v))}
                  width={75}
                  fontSize={11}
                />
                <Tooltip formatter={(v) => money(Number(v))} />
                <Bar dataKey="spent" fill="#059669" radius={[6, 6, 0, 0]} />
                {compare && (
                  <Bar dataKey="income" fill="#3687cf" radius={[6, 6, 0, 0]} />
                )}
              </BarChart>
            )}
          </ResponsiveContainer>
          {pie ? (
            data.map((r, i) => (
              <div key={r.label} className="row line">
                <span>
                  <span style={{ color: colors[i % 6] }}>● </span>
                  {r.label}
                </span>
                {money(r.spent)}
              </div>
            ))
          ) : (
            <small>Green · expenses {compare ? " / Blue · income" : ""}</small>
          )}
        </>
      )}
    </div>
  );
}
export default function Dashboard({
  analytics = false,
}: {
  analytics?: boolean;
}) {
  const [from, start] = useState(
      analytics ? today().slice(0, 4) + "-01-01" : month,
    ),
    [to, end] = useState(today());
  const range = "?from=" + from + "&to=" + to;
  const q = useData("/summary" + range),
    groups = useData("/groups"),
    recent = useData<Row[]>("/transactions" + range);
  const rows: Row[] = q.data?.series ?? [];
  const total = (k: string) => rows.reduce((s, r) => s + r[k], 0);
  const limit = q.data?.budgets.find(
    (b: Row) => b.period === "Monthly" && !b.category,
  );
  const net = groups.data?.groups.reduce(
    (s: number, g: Row) => s + g.balance,
    0,
  );
  return (
    <div className="stack">
      <div className="row">
        <div className="flex flex-wrap gap-2">
          <label>
            From
            <input
              type="date"
              value={from}
              onChange={(e) => start(e.target.value)}
            />
          </label>
          <label>
            To
            <input
              type="date"
              value={to}
              onChange={(e) => end(e.target.value)}
            />
          </label>
        </div>
        <div className="flex gap-2">
          <button
            className="soft"
            onClick={() => {
              start(month);
              end(today());
            }}
          >
            This month
          </button>
          <button
            className="soft"
            onClick={() => {
              start(today().slice(0, 4) + "-01-01");
              end(today());
            }}
          >
            This year
          </button>
        </div>
      </div>
      {!q.data ? (
        <Loading error={q.error} />
      ) : (
        <>
          <div className="panel hero">
            <small>Income less expenses · selected dates</small>
            <h1 className="my-3">{money(total("income") - total("spent"))}</h1>
            <div className="row">
              <p>Income {money(total("income"))}</p>
              <p>Expenses {money(total("spent"))}</p>
              <p>Includes group shares {money(total("allocated"))}</p>
            </div>
          </div>
          <div className="grid3">
            {[
              ["Spent today", money(q.data.today)],
              ["Net cash flow", money(total("cash"))],
              [
                "Monthly budget left",
                limit ? money(limit.amount - limit.used) : "No limit",
              ],
              ["Group balance", net == null ? "—" : money(net)],
            ].map(([a, b]) => (
              <div key={a} className="panel">
                <small>{a}</small>
                <h3>{b}</h3>
              </div>
            ))}
          </div>
          <p>
            Cash flow counts bills you paid and confirmed repayments. Expenses
            include only your share. Positive group balances are owed to you.
          </p>
          <div className="grid2">
            <div className="stack">
              <Plot title="Daily spending" items={bucket(rows, (r) => r.day)} />
              {analytics ? (
                <>
                  <Plot
                    title="Monthly income and expenses"
                    compare
                    items={bucket(rows, (r) => r.day.slice(0, 7))}
                  />
                  <Plot
                    title="Spending by week"
                    items={bucket(rows, (r) => {
                      const d = new Date(r.day);
                      d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
                      return d.toISOString().slice(0, 10);
                    })}
                  />
                </>
              ) : (
                <div className="panel">
                  <div className="row">
                    <h2>Recent entries</h2>
                    <Link to="/transactions">View ledger</Link>
                  </div>
                  {recent.data?.slice(0, 5).map((r) => (
                    <div className="row line" key={r.id}>
                      {r.title}
                      <b>
                        {r.kind === "Income" ? "+" : "−"}
                        {money(r.amount)}
                      </b>
                    </div>
                  ))}
                  {!recent.data?.length && (
                    <p>Your first entry will appear here.</p>
                  )}
                </div>
              )}
            </div>
            <div className="stack">
              <Plot
                title="Spending by category"
                pie
                items={bucket(rows, (r) => r.category)}
              />
              {analytics && (
                <Plot
                  title="Spending priority"
                  pie
                  items={bucket(rows, (r) => r.priority)}
                />
              )}
              <div className="panel">
                <h2>Current limits</h2>
                <Limits items={q.data.budgets} />
                <Link to="/budgets">Manage budgets</Link>
              </div>
            </div>
          </div>
          <div className="panel">
            <h2>Coming up · {q.data.pending.length} pending settlements</h2>
            {q.data.rules.map((r: Row, i: number) => (
              <p key={i}>
                {r.due} · {r.title} · {r.kind} {money(r.amount)}
              </p>
            ))}
            {q.data.pending.map((r: Row) => (
              <Link className="line block" key={r.id} to={"/groups/" + r.gid}>
                Settlement · {money(r.amount)}
              </Link>
            ))}
            {!q.data.rules.length && <p>No recurring entries scheduled.</p>}
          </div>
        </>
      )}
    </div>
  );
}
