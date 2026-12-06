"AI calls your clients for you" is an easy feature to demo and a hard one to price. Every call spends real money on voice synthesis and telephony, and if you get the numbers wrong, your best customers become your biggest loss. When I added AI reminder calls to **AgentGo**, a CRM for insurance agents, I measured the cost of real calls before setting a single price. This is that analysis.

:::glossary Words you'll see in this article
- **Unit economics**: the revenue and cost of one unit of your product, here one call and one subscriber.
- **Credits**: the voice platform's billing unit. Each second of generated speech consumes credits.
- **Telephony**: the phone-network leg of the call, billed per minute by the calling provider.
- **Answer rate**: the share of calls that a person actually picks up.
- **Gateway fee**: the percentage a payment provider keeps from each subscription payment.
- **Contribution margin**: revenue minus the costs that grow with usage.
:::

## What happens in one call

The agent taps **Auto Call** on a due. A server function picks up the job, the voice agent calls the client from an Indian number and speaks a short reminder in Tamil or English with the client's name, policy number, month and amount. It is a one-way message: it speaks, then ends the call. The result, recording and cost are logged against that due.

Two design choices matter for cost:

- **One-way, short script.** No open conversation means no surprise five-minute calls.
- **Server-side queue.** Bulk calls go out 4 at a time every 2 minutes, so a 200-client list cannot spike spending in one burst.

## Step 1: Measure a real call, not a pricing page

Pricing pages list rates per minute or per character. Real calls have greetings, pauses and ring time. So I took the numbers from actual calls in the voice platform's logs:

| Item | Measured / estimated | In ₹ |
|---|---|---|
| Voice: 23-second answered call | 166 credits = $0.033 | ≈ ₹2.90 (at ₹88/USD) |
| Telephony | ≈ ₹0.60 per minute (estimate) | ≈ ₹0.60 |
| **Total per answered call** | | **≈ ₹3.50** |
| Unanswered call | almost no speech generated | ≈ ₹0 |

The telephony figure is an estimate because the provider does not publish an India rate. That is why it is an editable setting in the admin panel rather than a constant in code.

After adding a polite closing line, calls got slightly longer, so I plan with **₹3.50–4.50 per answered call**.

## Step 2: Add the fixed costs

Per-call costs are not the whole story. The voice platform's starter plan is about $6 (≈ ₹528) a month, plus any number rental. That plan includes only a limited number of minutes; beyond them, overage is roughly $0.08 a minute. Fixed costs are why a free tier with AI calls would lose money from the first user.

## Step 3: Build the plans from the cost, not the other way round

| Plan | Price | After 2.36% gateway fee | AI calls | Call cost | Margin per user |
|---|---|---|---|---|---|
| Base | Free | – | 0 | ₹0 | ₹0 (hosting only) |
| Pro | ₹999/mo | ₹975 | 10 | ₹35 | ≈ ₹940 |
| Elite | ₹1,999/mo | ₹1,952 | "unlimited" (planned at 60) | ₹210 | ≈ ₹1,742 |

Three rules came out of this:

1. **The free plan gets no AI calls.** Calls are the only feature with a real marginal cost.
2. **"Unlimited" needs a planning number.** I modelled Elite at 60 calls a month. If heavy users go far beyond that, the plan still has room, but the dashboard will show it early.
3. **Retries are capped.** An unanswered or busy call is retried after 2 hours, at most twice, and skipped if the due is already paid. Unanswered calls are nearly free, but capping them keeps clients from being annoyed.

## Step 4: Put the numbers on a dashboard

The admin panel has an **AI Calls & Profit** view showing this month's calls, answer rate, voice credits in USD and ₹, cost per call and profit per plan. Each call shows its type (bulk, scheduled or retry) and its cost in credits. The cost inputs are editable, so when a provider changes its rates I update a form instead of shipping code.

This is the part I would insist on for any AI feature: **measure cost per unit in production, and make it visible to whoever sets prices.**

## Sensitivity: what moves the margin

- **Call length** is the biggest lever. Every extra 10 seconds of speech adds roughly ₹1.20 in voice cost.
- **Exchange rate.** Voice is billed in USD, so a weaker rupee raises cost without anything changing in the product.
- **Answer rate** cuts both ways: more answered calls means more value delivered and more spend.

:::faq
### Why not let the AI hold a full conversation?
Open conversations make call length, and therefore cost, unpredictable. For a payment reminder, a clear one-way message does the job.

### Is ₹3.50 per call the same everywhere?
No. It depends on your voice plan, telephony provider, language and script length. Measure your own calls before you price.

### What about payment gateway choice?
Indian gateways charge roughly 2% plus GST on subscriptions. The plan table above already includes a 2.36% fee.
:::

## Conclusion

AI features are not free just because they are automated. Measure a real unit, include the fixed costs, design plans around them and keep the numbers on a dashboard. Then "AI calls your clients" is a feature you can afford to sell.

*More in the [AgentGo case study](../projects/project-detail.html?id=c3bac5f9-b445-44b2-ba85-f2afbb101e39).*
