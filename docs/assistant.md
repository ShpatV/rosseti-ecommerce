# Shop assistant (chatbot)

Answers shoppers in Albanian and English. **Every fact comes from our own database**; no part of the
assistant can invent a price, a size or stock.

## How a question is answered

```
POST /v1/assistant/ask
  1. Same question     as a saved wording, but for endings, filler words or a typo -> saved answer
  2. Trained model     which saved answer, "products" or "other", and how sure     -> saved answer
  3. Product question  colour, size, price and garment words -> catalog search     -> product cards
  4. Gemini            only when 1-3 are not sure and it is switched on. Remembered -> back to 2 or 3
                       understandings are reused first and cost nothing
  5. Nobody knows      phone, Instagram, suggestions; the question is saved        -> staff add the answer
```

Everything up to step 4 runs in our own API, in about 7 ms, for free. Without Gemini, an unsure guess is still given
(shoppers can say it is not what they meant); with it, Gemini decides.

- **Training.** The model (`classifier.ts`) is a small logistic regression on words and pieces of words. It learns the
  wordings of the saved answers in memory, in one to three seconds, when the chat first loads or after staff change an
  answer. There is nothing to install, store or deploy. More wordings make it better.
- **The CSV.** Admin > Chat assistant > "Teach many questions at once" downloads every saved question, Gemini's guesses
  and the unanswered ones (`answer,language,question,note`). Staff fill in or correct the first column and load it
  again. Loading adds questions, or moves them to the answer in the file; it never deletes one.
  `apps/api/data/assistant-questions.csv` is a ready set of about 1,500 for the starter answers.
- **One by one** works too: missed questions are listed in the admin with how often they were asked.
- **Live values.** Answers can hold `{deliveryFee}`, `{freeDeliveryFrom}`, `{paymentMethods}`, `{phone}`, `{address}` and
  `{hours}`. They are filled from Settings on every question. A line whose value is not set is left out.
- **Stock** follows the catalog rule: only available or not, never a count.

## Code

| File (`apps/api/src/modules/assistant`) | Job                                                                  |
| --------------------------------------- | -------------------------------------------------------------------- |
| `text.ts`, `matcher.ts`                 | Pure: fold ë/ç, find the same question among the wordings            |
| `classifier.ts`, `topics.ts`            | Pure: the trained model, and what is a product or not our business   |
| `product-query.ts`                      | Pure: words -> catalog filters                                       |
| `assistant.service.ts`                  | The order of the steps above                                         |
| `assistant-admin.service.ts`            | Saved answers and missed questions, audited, with optimistic locking |
| `assistant.repository.ts`               | The only code that touches the `Assistant*` tables                   |
| `question-reader.ts`, `gemini.ts`       | What a question means, in our own ids and filters                    |
| `starters.ts`                           | First answers, written from the info pages; staff load and edit them |

## Privacy and abuse

- Emails and long numbers (phones, orders) are removed before a missed question is saved. No IP, account or visit id is
  stored with it, and a question nobody repeats is deleted after 90 days.
- What Gemini understood is kept the same way (`AssistantReading`) and forgotten when a shopper says it was wrong.
- Order status is never shown in the chat; it links to Track order, which checks the number and the phone.
- Questions are limited to 300 characters and rate limited per IP.
- Off until an admin switches it on. Staff can try it in the admin first.

## Gemini

- `question-reader.ts` is what the assistant needs from an AI; `gemini.ts` is the Google version of it. Another
  provider is one new file.
- It is called only when `GEMINI_API_KEY` is set **and** an admin switched it on in Admin > Chat assistant.
- `AssistantAiUse` counts questions per day in the shop's time zone. Visitors are a keyed hash of day and IP, deleted
  when a later day's first question comes in. People behind one IP (a mobile network, an office) share the visitor limit.
- Emails and long numbers are removed before a question is sent, and the request asks Google not to log it. Shoppers
  read in the chat that Gemini may see their question.
- With `docker compose`, put `GEMINI_API_KEY=...` in a `.env` file next to `docker-compose.yml` (git ignores it) and run
  `docker compose up -d`, which recreates the API; `docker compose restart` keeps the old value. `pnpm dev` reads
  `apps/api/.env` instead.
- **Use a project with billing on.** On Google's free tier, questions may be used to improve Google's products.
- `gemini-3.5-flash-lite` cost $0.30 per million tokens in and $2.50 out in late 2026. At an estimated 1,000 tokens in
  and 100 out per question, 500 questions come to roughly $0.30 a month. Check Google's price page before raising limits.

## How good is it

`pnpm --filter @rosseti/api assistant:eval` asks the 101 questions in `data/assistant-test-questions.csv` and counts the
right replies. They are hard on purpose: made up after the training set, with few words in common, half in everyday
Kosovo Albanian. **They are not real shoppers' questions**; replace them with real ones from the admin once there are
some, and never add them to the training set (a test checks this).

| December 2026                           | Right | Wrong reply |
| --------------------------------------- | ----- | ----------- |
| Before (word matching, starter answers) | 28%   | 23%         |
| Trained model and CSV, without Gemini   | 60%   | 22%         |

The model is sure enough not to ask Gemini for 37 of the 101, and right on 32 of those. `--gemini` measures the whole
chat with a real key.

## Why not RAG or fine-tuning

- **RAG** finds the few texts that matter among too many to send. Here all saved questions fit in one Gemini request of
  about 1,000 tokens, so there is nothing to leave out. Search by meaning could still replace some Gemini questions: with
  `gemini-embedding-2` ($0.20 per million tokens) a question costs next to nothing, but at 500 a month Gemini itself
  costs about $0.30, so it would save cents and add a second Google service. `assistant:eval --rag` measures it against
  our model; look again at several thousand questions a month, or when the shop has hundreds of answers.
- **Fine-tuning, LoRA**: the Gemini API has no model that can be fine-tuned, an open model needs a server with a graphics
  card, and neither would know today's prices and stock.

## Phases

1. **Saved answers and product search** (done). No AI, no running cost.
2. **Gemini reads the questions we are not sure of** (done, off by default). It gets the question when we are not sure, our category, colour and size names and the
   saved questions, and may only return a saved answer's id or catalog filters, validated with zod. It never writes
   text for shoppers. Limits in the admin (default 10 per shopper a day, 500 a month for the shop), counted in Postgres.
   Past a limit, on an error or without `GEMINI_API_KEY`, the assistant works as in phase 1.
3. **Style advice**: "a wedding on Saturday, I am 1.85 m and 90 kg" -> suits in stock, using the size guide.
4. **Report**: what shoppers ask, what was missed, what Gemini cost.
