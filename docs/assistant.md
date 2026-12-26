# Shop assistant (chatbot)

Answers shoppers in Albanian and English. **Every fact comes from our own database**; no part of the
assistant can invent a price, a size or stock.

## How a question is answered

```
POST /v1/assistant/ask
  1. Saved answers     staff-written wordings in EN/SQ, matched in memory          -> answer
  2. Product question  colour, size, price and category words -> catalog search    -> product cards
  3. Saved answers     again, accepting a looser match                             -> answer
  4. Product names     the words that are left, searched in product names          -> product cards
  5. (phase 2) Gemini  reads the question, returns WHICH saved answer or filters   -> back to 1 or 2
  6. Nobody knows      phone, Instagram, suggestions; the question is saved        -> staff add the answer
```

- **"Training"** is step 6: Admin > Chat assistant lists missed questions with how often they were asked. Staff
  write an answer, or attach the wording to an existing one, and the next shopper gets it. No model is trained.
- **Live values.** Answers can hold `{deliveryFee}`, `{freeDeliveryFrom}`, `{paymentMethods}`, `{phone}`, `{address}` and
  `{hours}`. They are filled from Settings on every question. A line whose value is not set is left out.
- **Stock** follows the catalog rule: only available or not, never a count.

## Code

| File (`apps/api/src/modules/assistant`) | Job                                                                  |
| --------------------------------------- | -------------------------------------------------------------------- |
| `text.ts`, `matcher.ts`                 | Pure: fold ë/ç, drop filler words, score a question against wordings |
| `product-query.ts`                      | Pure: words -> catalog filters                                       |
| `assistant.service.ts`                  | The order of the steps above                                         |
| `assistant-admin.service.ts`            | Saved answers and missed questions, audited, with optimistic locking |
| `assistant.repository.ts`               | The only code that touches `AssistantAnswer` and `AssistantMiss`     |
| `starters.ts`                           | First answers, written from the info pages; staff load and edit them |

## Privacy and abuse

- Emails and long numbers (phones, orders) are removed before a missed question is saved. No IP, account or visit id is
  stored with it, and a question nobody repeats is deleted after 90 days.
- Order status is never shown in the chat; it links to Track order, which checks the number and the phone.
- Questions are limited to 300 characters and rate limited per IP.
- Off until an admin switches it on. Staff can try it in the admin first.

## Phases

1. **Saved answers and product search** (this one). No AI, no running cost.
2. **Gemini reads the questions step 1-4 miss.** It gets the question, our category, colour and size names and the
   saved questions, and may only return a saved answer's id or catalog filters, validated with zod. It never writes
   text for shoppers. Limits in the admin (default 10 per shopper a day, 500 a month for the shop), counted in Postgres.
   Past a limit, on an error or without `GEMINI_API_KEY`, the assistant works as in phase 1.
3. **Style advice**: "a wedding on Saturday, I am 1.85 m and 90 kg" -> suits in stock, using the size guide.
4. **Report**: what shoppers ask, what was missed, what Gemini cost.
