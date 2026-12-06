AgentGo calls insurance clients to remind them about unpaid premiums, using an AI voice in Tamil or English. Placing one call is easy. The difficulty starts when an agent taps "call everyone this month" and closes the app: hundreds of calls must go out, some won't be answered, some numbers will be wrong, and some clients will pay halfway through. This post covers the rules I settled on for queuing and retrying those calls, and why each one exists.

:::glossary Words you'll see in this article
- **Queue**: a table of jobs waiting to run. A worker takes jobs from it in order.
- **Retry**: placing the same call again after it failed.
- **Idempotent**: safe to run twice. Running it again doesn't cause a second side effect.
- **Retryable error**: a failure that may succeed later (busy line). A non-retryable one won't (invalid number).
- **SIP code**: the numeric status a phone network returns, such as 486 for busy.
:::

## How a bulk call flows

1. **The app writes one row** to `call_schedules`: which agent, which due month and when to start. That's all the phone does, so the agent can close the app.
2. **A server job runs every 2 minutes.** When a schedule is due, it adds every pending due for that month to `call_queue`, if the client has a phone number and hasn't been called in the last **20 hours**.
3. **The job places calls 4 at a time**, by calling the `trigger-auto-call` edge function with a shared secret.
4. **A second function, `sync-call-status`,** asks the voice provider how each call ended and stores the outcome.
5. **Unanswered or busy calls are queued again** after **2 hours**, at most **twice**, if the agent has auto-retry switched on.

Each number in that list is a rule. Here is why each one is there.

## Rule 1: Never call a client who has already paid

A retry may run hours after the first attempt. In that time, the client may have paid. So the edge function checks the due again on every internal call, right before dialling:

```ts
if (isInternal && due.status !== "pending") {
  return json({ error: "Due already paid" }, 409);
}
```

The check happens at **call time, not queue time**. A call queued at 10:00 for a due paid at 11:30 is skipped at 12:00. Reminding someone who has just paid is the fastest way to annoy them, and it is the one mistake this system must never make.

## Rule 2: Sort failures before retrying them

Retrying everything wastes money and can mean calling a wrong number three times. So the dial error is classified first:

```ts
function classifyDialError(raw: string) {
  const r = raw.toLowerCase();
  if (r.includes("408") || r.includes("480") || r.includes("no answer"))
    return { status: "no-answer", reason: "Client did not answer." };
  if (r.includes("486") || r.includes("busy"))
    return { status: "busy", reason: "Client's line was busy." };
  if (r.includes("603") || r.includes("decline"))
    return { status: "busy", reason: "Client rejected the call." };
  if (r.includes("404") || r.includes("484") || r.includes("invalid"))
    return { status: "failed", reason: "Number is not reachable or invalid." };
  if (r.includes("402") || r.includes("balance"))
    return { status: "failed", reason: "Calling provider balance is low." };
  return { status: "failed", reason: `Call could not be connected (${raw.slice(0, 200)}).` };
}
```

| Outcome | Example cause | Retried? |
|---|---|---|
| `no-answer` | Phone rang until timeout (408, 480) | Yes |
| `busy` | Line busy (486) or rejected (603) | Yes |
| `failed`: invalid number | 404, 484 | No. The agent must fix the number |
| `failed`: low balance | 402 | No. Retrying can't help until the account is topped up |
| `completed` | Client heard the whole message | No |

Every reason is written in plain words, because the agent reads it in the app. "486" means nothing to an insurance agent, but "line was busy" does.

## Rule 3: Define "answered" honestly

A call that connects isn't automatically a success. `sync-call-status` only marks a call **completed** when the client answered, the whole message played without being cut, and the AI ended the call itself. A client who picks up and hangs up after three seconds is a failure with the reason "cut the call after 3 seconds". Voicemail is a failure too.

A strict definition keeps the success rate honest, and it means the agent knows exactly who still needs a personal follow-up.

## Rule 4: Cap retries and space them out

Two retries, two hours apart. The cap keeps cost predictable: no due can generate more than three calls in one run. The gap matters as much as the cap. Someone who is busy at 10:00 is often still busy at 10:05, but may be free at noon.

Each retry records where it came from:

```ts
const retryOf = isInternal && typeof body.retry_of === "string" ? body.retry_of : null;
const retryCount = isInternal ? Number(body.retry_count ?? 0) || 0 : 0;
```

Those two fields are saved in the call log, so the app can show "Retry 1" or "Retry 2" next to a call, and nobody has to guess why a client was called three times.

## Rule 5: Make a double run harmless

Schedulers sometimes fire twice, and people tap buttons twice. Two protections make that harmless:

- **The 20-hour window.** A client already called in the last 20 hours is skipped when the queue is filled, so running a bulk call twice doesn't call anyone twice.
- **The paid check from Rule 1**, which runs on every attempt.

## Rule 6: Only the server can retry

Retries arrive at the same endpoint as manual calls, so the endpoint has to tell them apart. Only requests with a valid secret, checked inside the database, may set `retry_of`, `retry_count` or act for another agent. A normal signed-in request can never pretend to be a retry. The phone number is always read from the client row, never from the request body, so the endpoint can't be used to call arbitrary numbers.

## Rule 7: Respect the plan limit on every attempt

Plan limits are checked on the server for each call, retries included. An agent on the free tier who reaches the monthly limit stops getting calls, whether they come from a manual tap or a retry.

:::faq
### Why 4 calls at a time?
It keeps the load on the voice provider and the phone numbers steady, and it spreads calls over a few minutes instead of ringing hundreds of clients at the same second.

### Why does the job run every 2 minutes instead of using a real queue service?
For this volume, a database table and a scheduled job are enough, and they are easy to inspect: every queued call is a row you can look at.

### What happens to a call with no final status?
If the provider hasn't reported an outcome after 15 minutes, `sync-call-status` marks it as failed with a clear reason instead of leaving it pending forever.
:::

## Conclusion

Most of the work in "retry failed calls" is deciding what *not* to do: don't call people who paid, don't retry wrong numbers, don't count a three-second hang-up as answered, and don't let a double tap call anyone twice. Write those rules down first, then the code is short.

*The costs behind each of these calls are in [What One AI Voice Call Really Costs](post.html?slug=ai-voice-call-unit-economics), and the product is in the [AgentGo case study](../projects/project-detail.html?id=c3bac5f9-b445-44b2-ba85-f2afbb101e39).*
