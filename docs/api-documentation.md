# API guide
The browser uses /api/v1 through the same origin. Local [Swagger UI](http://127.0.0.1:8080/swagger-ui/index.html) and [OpenAPI JSON](openapi.json) describe MVC request types. Authentication filter routes are listed here separately. Keep cookies between calls. Before every write GET /csrf and send its token in X-CSRF-TOKEN. Use JSON except for login.

| Method and path | Inputs or result |
|---|---|
| GET /csrf | Masked token tied to the session |
| POST /register | name, email, password of 12–72 characters, max 72 UTF-8 bytes |
| POST /login | URL-encoded username (email) and password. Success 204 |
| POST /logout | Invalidate current session, 204 |
| GET, PUT /me | Read profile or send name and notifyMe |
| DELETE /me?confirm=true | Erase personal data, anonymize historical group membership |
| POST /token | email and verify boolean. Verification requires matching signed-in email |
| POST /redeem | proof from email and password for reset only |
| POST /password | proof is current password, password is replacement |
| GET /export | Personal JSON and shared records accessible to caller |
| GET /transactions | Required from and to in YYYY-MM-DD. Optional search, category, method, page starting at zero and sort new, old or amount. Returns up to 25 rows |
| POST /transactions | Example below. Returns generated ID |
| PUT, DELETE /transactions/{id} | Full edited entry including original request key, or delete by owned ID |
| POST /transactions/import | entries array of max 500 validated transactions, all or nothing |
| GET /summary | from and to, less than two years apart. Returns series, today, rules, pending, budgets, goals |
| POST /budgets | period Daily, Weekly or Monthly, category or empty string, amount, carry |
| POST /goals, PUT /goals/{id} | title, target, saved |
| GET, POST /groups | Memberships include member_count and pending_count. Create using name and optional emails array of up to 99 unique registered invitees. The owner counts as one. Invalid invitees roll back the entire group. |
| GET, PUT /groups/{g} | Members, suggestions, expenses, shares, payments, audit, or rename with name |
| POST /groups/{g}/invite | Registered email, owner only |
| POST /groups/invite/{id}?accept=true | Consume invitation. Use false to decline |
| POST /groups/{g}/expenses | request UUID, payer ID, title, category, amount, day, mode and parts object keyed by member ID |
| POST /groups/{g}/payments | request UUID, creditor ID, amount. Caller is debtor |
| POST /groups/{g}/payments/{id}?accept=true | Creditor confirms. Use false to decline |
| GET /notifications | Latest 100 alerts. Split alerts include group_id for a link to current settlements. |
| POST /ask | question up to 400 characters. Returns source, approved tip, verified totals, debt and trend records |
| DELETE /ask | Cancel active inference for current user |

```json
{"request":"f1341406-da49-4d3c-bfb8-8c133d15fab0","kind":"Expense","amount":12550,"day":"2026-01-03","time":"13:20","title":"Lunch","category":"Food and snacks","method":"UPI","priority":"Essential","notes":"","monthly":false}
```

Use a fresh UUID for each new financial write. ₹125.50 is 12550 paise. The CSV UI takes rupees and converts to paise. Split mode Equal ignores weights, Exact uses paise, Percentage uses basis points totaling 10,000 and Shares uses relative integers. Error responses include 400 for invalid/duplicate or inaccessible resources, 401 for missing login, 403 for invalid CSRF, 413 for large requests and 429 for rate limits. Some security-filter errors have no response body.
## Mobile guests
POST /groups accepts an optional guests array containing mobile and optional name. No account or invitation is required. Combine at most 99 guests and invitees on creation. POST /groups/{g}/guests adds a guest. PUT /groups/{g}/guests/{id} corrects the contact. Both require group ownership. Group details contain a guest flag on each member and owner-only contacts. POST /groups/{g}/guest-payments takes request UUID, debtor, creditor and amount in paise. The registered party, or the owner for two guests, records a completed transfer. It is audited and applies immediately. SMS and WhatsApp draft links open on the client. The server does not send external messages.
