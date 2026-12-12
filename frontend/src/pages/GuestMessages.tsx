import { useState } from "react";
import { Action, Form, Row, money, save, flash } from "../core";

export function GuestFields({
  suffix = "",
  label = "",
  guest,
  mobile,
}: {
  suffix?: string;
  label?: string;
  guest?: Row;
  mobile?: string;
}) {
  return (
    <div className="stack">
      <label>
        Guest name{label} (optional)
        <input
          name={"guest" + suffix}
          maxLength={60}
          defaultValue={guest?.name}
        />
      </label>
      <label>
        Mobile number{label}
        <input
          name={"mobile" + suffix}
          type="tel"
          inputMode="tel"
          required
          maxLength={32}
          placeholder="10 digits or +country code"
          defaultValue={mobile}
        />
      </label>
    </div>
  );
}

export function guestInput(f: Record<string, string>, suffix = "") {
  let mobile = f["mobile" + suffix].replace(/[\s()\-]/g, "");
  if (/^[6-9]\d{9}$/.test(mobile)) mobile = "+91" + mobile;
  if (/^91[6-9]\d{9}$/.test(mobile)) mobile = "+" + mobile;
  if (
    !/^\+[1-9]\d{7,14}$/.test(mobile) ||
    (mobile.startsWith("+91") && !/^\+91[6-9]\d{9}$/.test(mobile))
  )
    throw Error(
      "Enter a 10-digit Indian mobile number or include the international country code.",
    );
  return { name: f["guest" + suffix]?.trim() || "", mobile };
}

export function messageText(guest: Row, members: Row[], suggestions: Row[]) {
  const who = (id: number) => members.find((m) => m.uid === id)?.name;
  const lines = suggestions.flatMap((s) =>
    s.debtor === guest.uid
      ? ["Please pay " + money(s.amount) + " to " + who(s.creditor) + "."]
      : s.creditor === guest.uid
        ? [who(s.debtor) + " owes you " + money(s.amount) + "."]
        : [],
  );
  return (
    "Hi " +
    guest.name +
    ", " +
    (lines.length
      ? lines.join(" ")
      : "you have no outstanding payment for this group.")
  );
}

export function GuestMessages({ path, data }: { path: string; data: Row }) {
  const [editing, edit] = useState<number>();
  const guests = data.members.filter((m: Row) => m.guest);
  if (!guests.length) return null;
  return (
    <section className="panel stack">
      <h2>Message guests</h2>
      <small>
        Each draft uses the current net balance. Check the number and press Send
        in your messaging app. WhatsApp receives the number and text when you
        open it. SMS needs a linked phone or texting app.
      </small>
      {guests.map((m: Row) => {
        const mobile: string | undefined = data.contacts.find(
          (c: Row) => c.uid === m.uid,
        )?.mobile;
        const text = messageText(m, data.members, data.suggestions);
        const body = encodeURIComponent(text);
        return (
          <div key={m.uid} className="line stack">
            <div className="row">
              <b>
                {m.name} · {mobile ? "•••• " + mobile.slice(-4) : "No number"}
              </b>
              <button
                type="button"
                className="soft"
                onClick={() => edit(editing === m.uid ? undefined : m.uid)}
              >
                {editing === m.uid ? "Cancel" : "Edit contact"}
              </button>
            </div>
            {editing === m.uid ? (
              <Form
                label="Update guest"
                submit={async (f) => {
                  await save(path + "/guests/" + m.uid, guestInput(f), "PUT");
                  edit(undefined);
                }}
              >
                <GuestFields guest={m} mobile={mobile} />
              </Form>
            ) : (
              <>
                <p>{text}</p>
                {mobile && (
                  <div className="flex gap-2 flex-wrap">
                    <a
                      className="btn"
                      aria-label={"SMS " + m.name}
                      href={"sms:" + mobile + "?body=" + body}
                    >
                      SMS
                    </a>
                    <a
                      className="btn soft"
                      aria-label={"WhatsApp " + m.name}
                      href={
                        "https://wa.me/" + mobile.slice(1) + "?text=" + body
                      }
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      WhatsApp
                    </a>
                    <Action
                      run={async () => {
                        await navigator.clipboard.writeText(text);
                        flash("Message copied");
                      }}
                    >
                      Copy message
                    </Action>
                  </div>
                )}
              </>
            )}
          </div>
        );
      })}
    </section>
  );
}
