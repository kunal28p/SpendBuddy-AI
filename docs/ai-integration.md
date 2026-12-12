# SpendBuddy intelligence

```mermaid
flowchart LR
 Q[Question] --> Intent[Local keyword intent]
 Session --> SQL[Read private aggregates]
 SQL --> Stats[Rolling totals and outliers]
 Intent --> Gate[Bounded worker and scoped cache]
 Stats --> Gate
 Gate --> Ollama[Spring AI and Qwen 0.5B]
 Ollama --> Check[Validate one JSON tip key]
 Check --> UI[Approved copy and verified values]
 Gate --> Fallback[Timeout or unavailable]
 Fallback --> UI
```

Companion.java queries authenticated records in paise. It computes rolling seven-day comparisons, largest increases by category, optional purchases, top categories, subscriptions, and unusually large personal charges above twice the 28-day average. With at least seven spending days it extrapolates the last 28 calendar days to the length of next month. Sparse history and irregular tuition bills can distort that estimate. The daily guide reserves scheduled essential bills, clamps negative results to zero and divides by remaining days including today.

The selected model is qwen2.5:0.5b, about 398 MB on disk here. Local CPU inference was verified. The model receives an intent, verified aggregates and optional count. Merchant names, notes, raw prompts, account identifiers and member names stay outside inference. The response must parse as a single JSON object selecting plan, review or pause. The UI supplies the explanation and monetary values from deterministic results. This is deliberately constrained and cannot answer arbitrary conversational queries or act on the ledger.

One worker accepts three queued calls with an eight-second caller timeout. DELETE /ask cancels the tracked future. Cancellation is best effort for the underlying client. The local bounded cache key hashes the user and relevant input summary. Six requests per user per minute are allowed. Offline mode uses the same safe advice library. The core app remains usable without a model.

Observed tests on 12 December 2026 included offline fallback around 8.03 s during initial warm-up, a direct CPU model call and successful integrated responses in 1.269 s and 1.651 s. These are individual samples. No inference throughput guarantee is implied. Use a separate /ask test so inference time does not distort the ordinary HTTP measurements.