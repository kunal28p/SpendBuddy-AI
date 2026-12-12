import { QueryClient, useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
export const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15000 } },
});
export type Row = Record<string, any>;
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
export const month = today().slice(0, 7) + "-01";
export const cats = [
  "Food and snacks",
  "Hostel and rent",
  "Transportation",
  "College fees",
  "Education",
  "Shopping",
  "Mobile recharge",
  "Entertainment",
  "Health",
  "Subscriptions",
  "Other",
];
export const methods = [
  "Cash",
  "UPI",
  "Debit card",
  "Credit card",
  "Bank transfer",
  "Other",
];
export const priorities = ["Unclassified", "Essential", "Optional"];
export function paise(s: string) {
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(s))
    throw Error("Enter rupees with up to two decimal places.");
  const [a, b = ""] = s.split(".");
  return Number(BigInt(a) * 100n + BigInt(b.padEnd(2, "0")));
}
export function decimal(n: number) {
  const a = BigInt(n);
  return (
    (a < 0 ? "-" : "") +
    String((a < 0 ? -a : a) / 100n) +
    "." +
    String((a < 0 ? -a : a) % 100n).padStart(2, "0")
  );
}
export function money(n: number) {
  const [a, b] = decimal(n).split(".");
  return (
    (n < 0 ? "−" : "") +
    "₹" +
    BigInt(a.replace("-", "")).toLocaleString("en-IN") +
    (b === "00" ? "" : "." + b)
  );
}
export function flash(message: string) {
  window.dispatchEvent(new CustomEvent("notice", { detail: message }));
}
export async function api(
  path: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
): Promise<any> {
  const form = body instanceof URLSearchParams;
  const headers: Record<string, string> = {};
  if (method !== "GET") {
    headers["X-CSRF-TOKEN"] = (await api("/csrf")).token;
    if (!form) headers["Content-Type"] = "application/json";
  }
  const res = await fetch("/api/v1" + path, {
    method,
    headers,
    body: form ? body : JSON.stringify(body),
  });
  if (res.status === 401 && path != "/login") {
    if (path != "/me") {
      client.clear();
      location.assign("/login");
    }
    return null;
  }
  const data = await res.text();
  if (!res.ok)
    throw Error(
      res.status === 401
        ? "Check email and password."
        : res.status === 429
          ? "Too many requests. Try again in a minute."
          : res.status === 503
            ? "Email service unavailable."
            : res.status === 403
              ? "Session expired. Please reload."
              : "Check your input, access and possible duplicates (" +
                res.status +
                ").",
    );
  return data ? JSON.parse(data) : null;
}
export function useData<T = Row>(path: string) {
  return useQuery<T>({
    queryKey: [path],
    queryFn: () => api(path),
    refetchInterval: path === "/notifications" ? 15000 : false,
    refetchOnMount: path === "/notifications" ? "always" : true,
  });
}
export async function save(path: string, body: unknown, method = "POST") {
  const r = await api(path, body, method);
  await client.invalidateQueries();
  flash("Changes saved");
  return r;
}
export function Form({
  children,
  submit,
  label = "Save",
}: {
  children?: ReactNode;
  submit: (f: Record<string, string>) => Promise<unknown>;
  label?: string;
}) {
  const [busy, set] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const el = e.currentTarget;
        set(true);
        try {
          await submit(
            Object.fromEntries(new FormData(el)) as Record<string, string>,
          );
          if (label !== "Apply filters") el.reset();
        } catch (e) {
          flash((e as Error).message);
        } finally {
          set(false);
        }
      }}
    >
      {children}
      <button disabled={busy}>{busy ? "Working…" : label}</button>
    </form>
  );
}
export function Field({
  name,
  label = name,
  type = "text",
  value,
  options,
  optional = false,
  max,
}: {
  name: string;
  label?: string;
  type?: string;
  value?: any;
  options?: string[];
  optional?: boolean;
  max?: string;
}) {
  return (
    <label>
      {label}
      {options ? (
        <select name={name} defaultValue={value} required={!optional}>
          {options.map((o) => (
            <option key={o} value={o}>
              {o || "All"}
            </option>
          ))}
        </select>
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={value}
          required={!optional}
          max={max}
          minLength={type === "password" ? 12 : undefined}
          maxLength={type === "password" ? 72 : 500}
        />
      )}
    </label>
  );
}
export function Action({
  children,
  run,
}: {
  children: ReactNode;
  run: () => Promise<unknown>;
}) {
  const [busy, set] = useState(false);
  return (
    <button
      className="soft"
      type="button"
      disabled={busy}
      onClick={async () => {
        set(true);
        try {
          await run();
        } catch (e) {
          flash((e as Error).message);
        } finally {
          set(false);
        }
      }}
    >
      {children}
    </button>
  );
}
export function download(name: string, text: string) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "application/octet-stream" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Loading({ error }: { error?: Error | null }) {
  return error ? (
    <p role="alert">{error.message}</p>
  ) : (
    <div role="status" className="animate-pulse panel">
      Loading your records…
    </div>
  );
}
