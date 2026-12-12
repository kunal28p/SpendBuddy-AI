import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { cats } from "../core";
import { Wallet, Sparkles, Users, ChartColumn } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  api,
  client,
  flash,
  save,
  download,
  Action,
  Field,
  Form,
  useData,
  Row,
  money,
  Loading,
} from "../core";
export default function Auth() {
  const path = useLocation().pathname,
    signup = path === "/register";
  const schema = z.object({
    email: z.email(),
    password: z.string().min(12).max(72),
    name: signup ? z.string().trim().min(1).max(60) : z.string().optional(),
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });
  return (
    <main className="min-h-screen grid md:grid-cols-2">
      <section className="hero flex flex-col justify-center gap-7 p-8 lg:p-24">
        <div className="brand pl-0">
          <Wallet />
          SpendBuddy
        </div>
        <h1 className="!text-5xl lg:!text-6xl">
          Your money,
          <br />
          <span className="text-emerald-300">between classes.</span>
        </h1>
        <p>Plan your allowance, share a bill and see where the month went.</p>
        <div className="stack">
          <span className="flex gap-3">
            <ChartColumn />
            Daily spending and budgets
          </span>
          <span className="flex gap-3">
            <Users />
            Group bills down to the paise
          </span>
          <span className="flex gap-3">
            <Sparkles />
            Personal insights with offline support
          </span>
        </div>
      </section>
      <section className="self-center max-w-md mx-auto w-full p-7 stack">
        {path === "/reset" ? (
          <>
            <h2>Recover access</h2>
            <Form
              label="Send code"
              submit={async (f) => {
                await api("/token", { ...f, verify: false });
                flash("If registered, check your email.");
              }}
            >
              <Field name="email" type="email" />
            </Form>
            <Form
              label="Reset password"
              submit={async (f) => {
                await api("/redeem", f);
                location.assign("/login");
              }}
            >
              <Field name="proof" label="Email code" />
              <Field name="password" type="password" label="New password" />
            </Form>
            <Link to="/login">Sign in</Link>
          </>
        ) : (
          <>
            <h1>{signup ? "Create your account" : "Welcome back"}</h1>
            <p>
              {signup
                ? "Start with a private, empty ledger."
                : "Sign in to your student workspace."}
            </p>
            <form
              onSubmit={handleSubmit(async (f) => {
                try {
                  if (signup) await api("/register", f);
                  await api(
                    "/login",
                    new URLSearchParams({
                      username: f.email,
                      password: f.password,
                    }),
                  );
                  await client.invalidateQueries();
                } catch (e) {
                  flash((e as Error).message);
                }
              })}
            >
              {signup && (
                <label>
                  Name
                  <input {...register("name")} />
                </label>
              )}
              <label>
                Email
                <input type="email" {...register("email")} />
              </label>
              <label>
                Password
                <input type="password" {...register("password")} />
                <small>12–72 characters, at most 72 UTF-8 bytes</small>
              </label>
              {Object.values(errors).map((e) => (
                <p key={e.message} role="alert">
                  {e.message}
                </p>
              ))}
              <button disabled={isSubmitting}>
                {signup ? "Create account" : "Sign in"}
              </button>
            </form>
            <div className="row">
              <Link to={signup ? "/login" : "/register"}>
                {signup ? "Sign in" : "Create account"}
              </Link>
              <Link to="/reset">Forgot password?</Link>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
export function Profile({ me }: { me: Row }) {
  return (
    <div className="grid2">
      <div className="panel stack">
        <h2>{me.email}</h2>
        <Form
          submit={(f) =>
            save("/me", { name: f.name, notifyMe: !!f.notifyMe }, "PUT")
          }
        >
          <Field name="name" value={me.name} />
          <label className="row">
            In-app alerts
            <input type="checkbox" defaultChecked={me.notify} name="notifyMe" />
          </label>
        </Form>
        {me.verified ? (
          "Email verified"
        ) : (
          <>
            <Action
              run={async () => {
                await api("/token", { verify: true, email: me.email });
                flash("Check your email");
              }}
            >
              Send verification code
            </Action>
            <Form submit={(f) => save("/redeem", f)} label="Verify email">
              <Field name="proof" label="Verification code" />
            </Form>
          </>
        )}
      </div>
      <div className="panel stack">
        <h2>Security and privacy</h2>
        <Form
          label="Change password"
          submit={async (f) => {
            await api("/password", f);
            location.assign("/login");
          }}
        >
          <Field name="proof" label="Current password" type="password" />
          <Field name="password" label="New password" type="password" />
        </Form>
        <Action
          run={async () =>
            download(
              "spendbuddy.json",
              JSON.stringify(await api("/export"), null, 2),
            )
          }
        >
          Export my data
        </Action>
        <Action
          run={async () => {
            if (
              confirm(
                "Delete personal records permanently? Shared group records will retain an anonymous member.",
              )
            ) {
              await api("/me?confirm=true", undefined, "DELETE");
              location.assign("/");
            }
          }}
        >
          Delete account
        </Action>
      </div>
    </div>
  );
}
export function Inbox() {
  const q = useData<Row[]>("/notifications");
  return (
    <div className="panel">
      {!q.data ? (
        <Loading error={q.error} />
      ) : q.data.length ? (
        q.data.map((n, i) => (
          <div className="row line" key={i}>
            <span>
              {n.message}{" "}
              {n.group_id && (
                <Link to={"/groups/" + n.group_id}>
                  View current settlements
                </Link>
              )}
            </span>
            <small>{new Date(n.created).toLocaleString()}</small>
          </div>
        ))
      ) : (
        "You’re all caught up."
      )}
    </div>
  );
}
function response(question: string, a: Row) {
  const q = question.toLowerCase(),
    v = a.values;
  const category = cats.find((c) => q.includes(c.toLowerCase().split(" ")[0]));
  const price = v["After purchase and essential bills"];
  if (q.includes("afford"))
    return price == null
      ? "Set a monthly budget and include the price in rupees to check it."
      : price >= 0
        ? "This fits the recorded limit with " +
          money(price) +
          " left after upcoming essential bills."
        : "This would exceed the available budget by " +
          money(-price) +
          " after essential bills.";
  if (q.includes("owe"))
    return a.debts.length
      ? "Review these group balances below. Confirm transfers under Groups."
      : "No net group receivables found.";
  if (q.includes("next month"))
    return v["Next month estimate from 28 days"] != null
      ? "At your recent daily average, next month is estimated at " +
          money(v["Next month estimate from 28 days"]) +
          "."
      : "Log at least seven spending days in four weeks for an estimate.";
  if (q.includes("subscription"))
    return a.subscriptions.length + " recurring subscriptions to review.";
  if (category)
    return category + " this month total " + money(v[category] ?? 0) + ".";
  if (q.includes("week") || q.includes("increase"))
    return (
      "Spending changed by " +
      money(v["Weekly change"]) +
      " compared with the previous seven days."
    );
  if (q.includes("budget"))
    return v["Budget left"] == null
      ? "Set a monthly limit in Budgets & goals."
      : "Your remaining monthly budget is " + money(v["Budget left"]) + ".";
  if (q.includes("reduce") || q.includes("optional"))
    return v["Optional this month"]
      ? "Reducing optional spending by a tenth would free up " +
          money(v["Optional savings at a 10% reduction"]) +
          "."
      : "No optional spending recorded this month.";
  const top = cats.filter((c) => v[c]).sort((x, y) => v[y] - v[x])[0];
  return top
    ? "Your largest category this month is " +
        top +
        " at " +
        money(v[top]) +
        "."
    : "No spending recorded this month.";
}
export function Chat() {
  const [answer, set] = useState<Row>(),
    [busy, wait] = useState(false);
  return (
    <div className="panel stack">
      <h2>Ask SpendBuddy</h2>
      <p>
        Try “Can I afford ₹500?” or “Where can I cut optional expenses?” Only
        summary figures and an intent label go to the local model.
      </p>
      <Form
        label="Ask SpendBuddy"
        submit={async (f) => {
          wait(true);
          try {
            set({ ...(await api("/ask", f)), question: f.question });
          } finally {
            wait(false);
          }
        }}
      >
        <Field name="question" />
      </Form>
      {busy && (
        <Action run={() => api("/ask", undefined, "DELETE")}>
          Cancel inference
        </Action>
      )}
      {answer && (
        <>
          <p>{answer.question}</p>
          <h2>{response(answer.question, answer)}</h2>
          {answer.increases.map((v: Row) => (
            <p key={v.category}>
              Weekly increase · {v.category} +{money(v.delta)}
            </p>
          ))}
          {answer.subscriptions.map((v: Row, i: number) => (
            <p key={i}>
              {v.title} · {money(v.amount)} due {v.due}
            </p>
          ))}
          <strong>
            {answer.source} · {answer.tip}
          </strong>
          <p>{answer.optionalCount} optional purchases this month</p>
          {Object.entries(answer.values).map(([k, v]) => (
            <div className="row line" key={k}>
              {k}
              <b>{money(Number(v))}</b>
            </div>
          ))}
          {answer.unusual.map((a: Row, i: number) => (
            <p key={i}>
              Over twice the recent average · {a.category} {money(a.amount)}
            </p>
          ))}
          {answer.debts.map((a: Row, i: number) => (
            <p key={i}>
              {a.team} · {a.name} owes the group {money(-a.balance)}
            </p>
          ))}
        </>
      )}
    </div>
  );
}
