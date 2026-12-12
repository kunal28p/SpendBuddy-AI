import { useState } from "react";
import { GuestFields, GuestMessages, guestInput } from "./GuestMessages";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Action,
  client,
  Field,
  Form,
  Row,
  Loading,
  decimal,
  cats,
  today,
  useData,
  save,
  paise,
  money,
} from "../core";
export default function Groups({ me }: { me: Row }) {
  const [size, resize] = useState(1);
  const [registered, setRegistered] = useState(false);
  const q = useData("/groups"),
    go = useNavigate(),
    id = useLocation().pathname.split("/")[2];
  if (!q.data) return <Loading error={q.error} />;
  if (id)
    return (
      <Detail
        key={id}
        group={q.data.groups.find((g: Row) => String(g.id) === id)}
        me={me}
      />
    );
  return (
    <div className="grid2">
      <div className="panel">
        <h2>Your groups</h2>
        {!q.data.groups.length && (
          <p>Create a group for your flat, class or trip.</p>
        )}
        {q.data.groups.map((g: Row) => (
          <Link className="row line" key={g.id} to={"/groups/" + g.id}>
            <span>
              {g.name}
              <small className="block">
                {g.member_count} joined · {g.pending_count} pending
              </small>
            </span>
            <b>{money(g.balance)}</b>
          </Link>
        ))}
      </div>
      <div className="panel stack">
        <h2>Start a group</h2>
        <Form
          label="Create group"
          submit={async (f) => {
            const guests = registered
              ? []
              : Array.from({ length: size - 1 }, (_, i) =>
                  guestInput(f, String(i)),
                );
            if (new Set(guests.map((x) => x.mobile)).size !== guests.length)
              throw Error("Use a different mobile number for each guest.");
            const emails = !registered
              ? []
              : Array.from({ length: size - 1 }, (_, i) =>
                  f["email" + i].trim().toLowerCase(),
                );
            if (
              new Set(emails).size !== emails.length ||
              emails.includes(me.email)
            )
              throw Error(
                "Enter a different registered email for each person. You are already included.",
              );
            try {
              const id = await save("/groups", {
                name: f.name,
                emails,
                guests,
              });
              setRegistered(false);
              resize(1);
              go("/groups/" + id);
            } catch (err) {
              if (err instanceof Error && err.message.includes("(400)"))
                throw Error(
                  registered
                    ? "Check the group name and make sure every invitee has a registered account."
                    : "Check the group name and guest mobile numbers.",
                );
              throw err;
            }
          }}
        >
          <Field name="name" label="Group name" />
          <label>
            How many people, including you?
            <select
              value={size}
              onChange={(e) => resize(Number(e.target.value))}
            >
              {Array.from({ length: 100 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                  {i === 0 ? " · Invite later" : ""}
                </option>
              ))}
            </select>
          </label>
          {size > 1 && (
            <label>
              Member type
              <select
                value={registered ? "registered" : "guest"}
                onChange={(e) => setRegistered(e.target.value === "registered")}
              >
                <option value="guest">Mobile guests · No account needed</option>
                <option value="registered">Registered users by email</option>
              </select>
            </label>
          )}
          {Array.from({ length: size - 1 }, (_, i) =>
            !registered ? (
              <GuestFields
                key={i}
                suffix={String(i)}
                label={" for person " + (i + 2)}
              />
            ) : (
              <Field
                key={i}
                name={"email" + i}
                type="email"
                label={"Registered email for person " + (i + 2)}
              />
            ),
          )}
          <small>
            {registered
              ? "Invitees join after accepting in Groups."
              : "You’re member 1. Guests join immediately. Indian numbers default to +91. Only you can see the numbers."}
          </small>
        </Form>
        {q.data.invites.map((i: Row) => (
          <div className="row" key={i.id}>
            {i.name}
            {[true, false].map((a) => (
              <Action
                key={String(a)}
                run={() => save("/groups/invite/" + i.id + "?accept=" + a, {})}
              >
                {a ? "Accept" : "Decline"}
              </Action>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
function Detail({ group, me }: { group?: Row; me: Row }) {
  const path = "/groups/" + group?.id,
    q = useData(path),
    [selection, select] = useState<number[] | null>(null),
    [total, setTotal] = useState(""),
    [mode, set] = useState("Equal"),
    [key, renew] = useState(crypto.randomUUID());
  if (!group) return <Link to="/groups">Return to groups</Link>;
  if (!q.data) return <Loading error={q.error} />;
  const { members, expenses, shares, payments, suggestions, audit } = q.data;
  const active: Row[] = members.filter((m: Row) => m.active !== false);
  const ids: number[] = active.map((m) => m.uid);
  const selected = ids.filter(
    (id) => selection === null || selection.includes(id),
  );
  const count = selected.length;
  let bill = 0;
  try {
    if (total) bill = paise(total);
  } catch {
    /* Incomplete input */
  }
  function changeCount(n: number) {
    select(
      [...selected, ...ids.filter((id) => !selected.includes(id))].slice(0, n),
    );
  }
  const name = (id: number) => members.find((m: Row) => m.uid === id)?.name;
  const guest = (id: number) => !!members.find((m: Row) => m.uid === id)?.guest;
  const canRecord = (s: Row) =>
    guest(s.debtor) && guest(s.creditor)
      ? me.id === group.owner
      : guest(s.debtor)
        ? s.creditor === me.id
        : s.debtor === me.id;
  return (
    <div className="stack">
      <div className="row">
        <Link to="/groups">← All groups</Link>
        <h2>
          {group.name} ·{" "}
          {money(members.reduce((n: number, m: Row) => n + m.paid, 0))} spent
        </h2>
      </div>
      <div className="grid2">
        <div className="stack">
          <div className="panel">
            <h2>Member balances · {active.length} joined</h2>
            <p>
              {group.pending_count} pending{" "}
              {group.pending_count === 1 ? "invitation" : "invitations"}
            </p>
            <Action
              run={async () => {
                await Promise.all([
                  q.refetch(),
                  client.invalidateQueries({ queryKey: ["/groups"] }),
                ]);
              }}
            >
              Refresh members
            </Action>
            {members.map((m: Row) => (
              <div className="row line" key={m.uid}>
                <div>
                  <b>
                    {m.name}
                    {m.guest ? " · Guest" : ""}
                    {m.uid === group.owner ? " · Owner" : ""}
                  </b>
                  <p>
                    Paid {money(m.paid)} · Share {money(m.owed)}
                  </p>
                </div>
                <b>
                  {m.balance >= 0 ? "Gets " : "Owes "}
                  {money(Math.abs(m.balance))}
                </b>
              </div>
            ))}
            {me.id === group.owner && (
              <div className="stack mt-4">
                <h3>Add a mobile guest</h3>
                <Form
                  label="Add guest"
                  submit={async (f) => {
                    try {
                      await save(path + "/guests", guestInput(f));
                      select(null);
                    } catch (error) {
                      if (
                        error instanceof Error &&
                        error.message.includes("(400)")
                      )
                        throw Error(
                          "Check the number. Each guest must have a different mobile number.",
                        );
                      throw error;
                    }
                  }}
                >
                  <GuestFields />
                  <small>
                    No sign-up or email needed. Guests join immediately.
                  </small>
                </Form>
                <details>
                  <summary>Invite a registered user instead</summary>
                  <Form
                    label="Invite member"
                    submit={(f) => save(path + "/invite", f)}
                  >
                    <Field name="email" type="email" label="Registered email" />
                  </Form>
                </details>
                <details>
                  <summary>Rename group</summary>
                  <Form submit={(f) => save(path, f, "PUT")}>
                    <Field name="name" value={group.name} />
                  </Form>
                </details>
              </div>
            )}
          </div>
          {me.id === group.owner && <GuestMessages path={path} data={q.data} />}
          <div className="panel stack">
            <h2>Settlements</h2>
            <p>Record payments already made. No money moves here.</p>
            {!suggestions.length && <b>All settled</b>}
            {suggestions.map((s: Row, i: number) => (
              <div key={i} className="line">
                <b>
                  {name(s.debtor)} → {name(s.creditor)} · {money(s.amount)}
                </b>
                {canRecord(s) && (
                  <Form
                    label={
                      guest(s.debtor) || guest(s.creditor)
                        ? "Record completed guest payment"
                        : "Record payment"
                    }
                    submit={async (f) => {
                      const withGuest = guest(s.debtor) || guest(s.creditor);
                      const amount = paise(f.amount);
                      if (
                        withGuest &&
                        !confirm(
                          "Confirm " +
                            name(s.debtor) +
                            " has already paid " +
                            money(amount) +
                            " to " +
                            name(s.creditor) +
                            "? This updates the ledger immediately.",
                        )
                      )
                        return;
                      await save(
                        path + (withGuest ? "/guest-payments" : "/payments"),
                        {
                          request: crypto.randomUUID(),
                          ...(withGuest ? { debtor: s.debtor } : {}),
                          creditor: s.creditor,
                          amount,
                        },
                      );
                    }}
                  >
                    <Field
                      name="amount"
                      label="Paid ₹"
                      value={decimal(s.amount)}
                    />
                  </Form>
                )}
              </div>
            ))}
            {payments.map((s: Row) => (
              <div key={s.id} className="stack">
                <p>
                  {name(s.debtor)} → {name(s.creditor)} · {money(s.amount)} ·{" "}
                  {s.confirmed ? "Confirmed" : "Pending"}
                </p>
                {!s.confirmed && me.id === s.creditor && (
                  <div className="row">
                    {[true, false].map((a) => (
                      <Action
                        key={String(a)}
                        run={() =>
                          save(path + "/payments/" + s.id + "?accept=" + a, {})
                        }
                      >
                        {a ? "Confirm received" : "Decline"}
                      </Action>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="panel">
          <h2>Add shared expense</h2>
          <Form
            key={key}
            label="Split expense"
            submit={async (f) => {
              if (!count) throw Error("Choose at least one person.");
              const parts: Row = {};
              for (const m of active)
                if (f["in" + m.uid])
                  parts[m.uid] = mode === "Equal" ? 1 : paise(f["v" + m.uid]);
              await save(path + "/expenses", {
                request: key,
                title: f.title,
                category: f.category,
                amount: paise(f.amount),
                day: f.day,
                payer: Number(f.payer),
                mode,
                parts,
              });
              select(null);
              setTotal("");
              renew(crypto.randomUUID());
            }}
          >
            <Field name="title" label="Description" />
            <label>
              Total ₹
              <input
                name="amount"
                inputMode="decimal"
                required
                value={total}
                onChange={(e) => setTotal(e.target.value)}
              />
            </label>
            <Field name="category" options={cats} />
            <Field name="day" type="date" max={today()} value={today()} />
            <label>
              Paid by
              <select name="payer" defaultValue={me.id}>
                {active.map((m: Row) => (
                  <option key={m.uid} value={m.uid}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Split method
              <select value={mode} onChange={(e) => set(e.target.value)}>
                {["Equal", "Exact", "Percentage", "Shares"].map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <label>
              Number of people splitting
              <select
                value={count}
                onChange={(e) => changeCount(Number(e.target.value))}
              >
                {count === 0 && <option value={0}>Choose people</option>}
                {active.slice(0, 100).map((m, i) => (
                  <option key={m.uid} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <strong aria-live="polite">
              Splitting among {count} of {active.length} members
            </strong>
            <small>
              Check the names below. After saving, the owner can open SMS or
              WhatsApp drafts under Message guests. Registered members get
              in-app alerts if enabled.
            </small>
            {active.length === 1 && (
              <p>Add a guest by mobile number to split this bill.</p>
            )}
            {active.map((m: Row) => (
              <div className="row" key={m.uid}>
                <label className="row">
                  <input
                    type="checkbox"
                    checked={selected.includes(m.uid)}
                    name={"in" + m.uid}
                    onChange={(e) =>
                      select(
                        e.target.checked
                          ? [...selected, m.uid]
                          : selected.filter((id) => id !== m.uid),
                      )
                    }
                  />
                  {m.name}
                </label>
                {mode === "Equal" && bill > 0 && selected.includes(m.uid) && (
                  <b>
                    {money(
                      Number(BigInt(bill) / BigInt(count)) +
                        (selected.indexOf(m.uid) < bill % count ? 1 : 0),
                    )}
                  </b>
                )}
                {mode !== "Equal" && selected.includes(m.uid) && (
                  <Field
                    name={"v" + m.uid}
                    label={
                      mode === "Percentage"
                        ? "Percent"
                        : mode === "Exact"
                          ? "Rupees"
                          : "Weight"
                    }
                    optional
                  />
                )}
              </div>
            ))}
          </Form>
        </div>
      </div>
      <div className="panel">
        <h2>Shared history</h2>
        {expenses.map((e: Row) => (
          <details key={e.id} className="line">
            <summary>
              {e.title} · {money(e.amount)} by {name(e.payer)} · {e.day} ·{" "}
              {e.mode} · {shares.filter((s: Row) => s.expense === e.id).length}{" "}
              participants
            </summary>
            {shares
              .filter((s: Row) => s.expense === e.id)
              .map((s: Row) => (
                <p key={s.uid}>
                  {name(s.uid)} · {money(s.amount)}
                </p>
              ))}
          </details>
        ))}
        <details>
          <summary>Activity log</summary>
          {audit.map((a: Row) => (
            <p key={a.id}>
              {name(a.uid)} · {a.event} · {new Date(a.created).toLocaleString()}
            </p>
          ))}
        </details>
      </div>
    </div>
  );
}
