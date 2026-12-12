import {
  useData,
  Row,
  Field,
  Form,
  paise,
  money,
  decimal,
  cats,
  save,
  today,
  month,
  Loading,
} from "../core";
export function Limits({ items }: { items: Row[] }) {
  return (
    <>
      {!items.length && <p>No limits set for this period.</p>}
      {items.map((b) => {
        const pct = Number((BigInt(b.used) * 100n) / BigInt(b.amount));
        return (
          <div key={b.period + b.category} className="line">
            <div className="row">
              <strong>
                {b.period} · {b.category || "All spending"}
              </strong>
              <b>{pct}%</b>
            </div>
            <progress value={Math.min(100, pct)} max={100} />
            <p>
              {money(b.used)} of {money(b.amount)} · {money(b.amount - b.used)}{" "}
              left{" "}
              {b.amount > b.base &&
                " · Includes " + money(b.amount - b.base) + " carried forward"}
            </p>
            {pct >= 50 && (
              <strong>
                {pct >= 100
                  ? "Limit reached"
                  : pct >= 90
                    ? "90% alert"
                    : pct >= 75
                      ? "75% alert"
                      : "Halfway there"}
              </strong>
            )}
          </div>
        );
      })}
    </>
  );
}
function Goal({ g }: { g?: Row }) {
  return (
    <Form
      label={g ? "Update savings" : "Add goal"}
      submit={(f) =>
        save(
          "/goals" + (g ? "/" + g.id : ""),
          { title: f.title, target: paise(f.target), saved: paise(f.saved) },
          g ? "PUT" : "POST",
        )
      }
    >
      <Field name="title" value={g?.title} />
      <Field name="target" label="Goal ₹" value={g && decimal(g.target)} />
      <Field name="saved" label="Saved ₹" value={g ? decimal(g.saved) : "0"} />
    </Form>
  );
}
export default function Plans() {
  const q = useData("/summary?from=" + month + "&to=" + today());
  if (!q.data) return <Loading error={q.error} />;
  return (
    <div className="grid2">
      <div className="stack">
        <div className="panel">
          <h2>Set or update a limit</h2>
          <Form
            submit={(f) =>
              save("/budgets", {
                ...f,
                amount: paise(f.amount),
                carry: !!f.carry,
              })
            }
          >
            <Field name="period" options={["Monthly", "Weekly", "Daily"]} />
            <Field name="category" options={["", ...cats]} optional />
            <Field name="amount" label="Limit ₹" />
            <label className="row">
              Repeat and carry unused base for one period
              <input type="checkbox" name="carry" />
            </label>
          </Form>
          <Limits items={q.data.budgets} />
        </div>
        <div className="panel">
          <h2>Monthly allowance</h2>
          <p>Record money received as recurring income.</p>
          <Form
            label="Record allowance"
            submit={(f) =>
              save("/transactions", {
                request: crypto.randomUUID(),
                kind: "Income",
                amount: paise(f.amount),
                category: "Other",
                title: "Allowance",
                method: f.method,
                day: today(),
                time: "00:00",
                priority: "Unclassified",
                monthly: true,
              })
            }
          >
            <Field name="amount" label="Allowance ₹" />
            <Field
              name="method"
              options={["Bank transfer", "Cash", "UPI", "Other"]}
            />
          </Form>
        </div>
      </div>
      <div className="stack">
        <div className="panel">
          <h2>Saving goals</h2>
          <Goal />
        </div>
        {q.data.goals.map((g: Row) => (
          <div className="panel" key={g.id}>
            <h2>{g.title}</h2>
            <progress max={g.target} value={g.saved} />
            <p>
              {money(g.saved)} of {money(g.target)}
            </p>
            <details>
              <summary>Update progress</summary>
              <Goal g={g} />
            </details>
          </div>
        ))}
      </div>
    </div>
  );
}
