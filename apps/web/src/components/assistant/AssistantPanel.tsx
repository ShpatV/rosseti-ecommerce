'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Icon } from '@/components/ui/Icon';
import { format } from '@/i18n/dictionaries';
import { ApiError } from '@/lib/api';
import { askAssistant, reportWrongAnswer, shopPath, type AssistantReply } from '@/lib/assistant';
import { localizeCard } from '@/lib/localized';
import { Price } from '@/components/product/Price';
import { telLink } from '@/lib/shop';
import styles from './Assistant.module.css';

export interface Message {
  question: string;
  /** Nothing yet: still looking it up. */
  reply?: AssistantReply | { kind: 'failed' } | { kind: 'too-many' };
  /** The shopper said this was not what they meant. */
  wrong?: boolean;
}

export interface PanelProps {
  suggestions: string[];
  /** Google's Gemini may read a question: shoppers are told. */
  ai: boolean;
  phone: string | null;
  instagram: string | null;
  messages: Message[];
  setMessages: Dispatch<SetStateAction<Message[]>>;
  onClose: () => void;
}

const MAX_LENGTH = 300;
const isPhone = () => window.matchMedia?.('(max-width: 40rem)').matches ?? false;

/** The chat window. Not modal: on a computer the shop stays usable beside it. */
export function AssistantPanel(props: PanelProps) {
  const { suggestions, messages, setMessages, onClose } = props;
  const { t, locale } = useI18n();
  const a = t.assistant;
  const titleId = useId();
  const [draft, setDraft] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const last = useRef<HTMLLIElement>(null);
  const busy = messages.some((m) => !m.reply);

  useEffect(() => field.current?.focus({ preventScroll: true }), []);
  // The newest question at the top of the window, with its answer under it.
  // Braces matter: Chrome returns a promise here, which React would take for a cleanup.
  useEffect(() => {
    last.current?.scrollIntoView?.({ block: 'start' });
  }, [messages]);

  const patch = (index: number, change: Partial<Message>) =>
    setMessages((all) => all.map((m, i) => (i === index ? { ...m, ...change } : m)));

  async function ask(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const index = messages.length;
    setDraft('');
    setMessages((all) => [...all, { question }]);
    field.current?.focus({ preventScroll: true });
    try {
      patch(index, { reply: await askAssistant(question, locale) });
    } catch (err) {
      const tooMany = err instanceof ApiError && err.status === 429;
      patch(index, { reply: { kind: tooMany ? 'too-many' : 'failed' } });
    }
  }

  function notMeant(index: number) {
    patch(index, { wrong: true });
    // The shopper gets the contact either way; the report is for staff.
    void reportWrongAnswer(messages[index]!.question, locale).catch(() => {});
  }

  /** On a phone the window covers the page a link opens. */
  const followed = () => {
    if (isPhone()) onClose();
  };

  return (
    <section
      role="dialog"
      aria-labelledby={titleId}
      className={styles.panel}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <header className={styles.header}>
        <h2 id={titleId}>{a.title}</h2>
        <button type="button" className={styles.close} aria-label={a.close} onClick={onClose}>
          <Icon name="close" size={22} />
        </button>
      </header>

      <div className={styles.scroll}>
        <p className={styles.intro}>{a.intro}</p>
        {messages.length === 0 && suggestions.length > 0 && (
          <Suggestions label={a.suggestions} items={suggestions} onPick={ask} />
        )}
        <ol className={styles.messages} role="log" aria-live="polite">
          {messages.map((m, i) => (
            <li key={i} ref={i === messages.length - 1 ? last : undefined}>
              <p className={styles.mine}>
                <span className="visually-hidden">{a.you}: </span>
                {m.question}
              </p>
              <div className={styles.reply}>
                <Reply message={m} onPick={ask} onFollow={followed} />
                {m.reply && needsContact(m) && (
                  <Contact phone={props.phone} instagram={props.instagram} onFollow={followed} />
                )}
                {!m.wrong && (m.reply?.kind === 'answer' || m.reply?.kind === 'products') && (
                  <button type="button" className={styles.wrong} onClick={() => notMeant(i)}>
                    {a.wrong}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>

      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void ask(draft);
        }}
      >
        <div className={styles.row}>
          <input
            ref={field}
            className="input"
            type="text"
            aria-label={a.label}
            placeholder={a.placeholder}
            autoComplete="off"
            enterKeyHint="send"
            maxLength={MAX_LENGTH}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" aria-label={a.send} disabled={busy || !draft.trim()}>
            <Icon name="arrow" />
          </button>
        </div>
        <p className={styles.privacy}>
          {a.privacy}
          {props.ai && ` ${a.aiNotice}`}
        </p>
      </form>
    </section>
  );
}

const needsContact = (m: Message) =>
  m.wrong || m.reply?.kind === 'unknown' || m.reply?.kind === 'failed';

function Reply({
  message: { reply, wrong },
  onPick,
  onFollow,
}: {
  message: Message;
  onPick: (question: string) => void;
  onFollow: () => void;
}) {
  const { t, locale, href } = useI18n();
  const a = t.assistant;
  if (!reply) return <p className={styles.thinking}>{a.thinking}</p>;
  if (wrong) return <p>{a.wrongThanks}</p>;

  switch (reply.kind) {
    case 'failed':
      return <p>{a.failed}</p>;
    case 'too-many':
      return <p>{a.tooMany}</p>;
    case 'unknown':
      return (
        <>
          {reply.suggestions.length > 0 && (
            <Suggestions label={a.maybe} items={reply.suggestions} onPick={onPick} />
          )}
          <p>{a.unknown}</p>
        </>
      );
    case 'answer':
      return (
        <>
          <p className={styles.text} lang={reply.locale}>
            {reply.text}
          </p>
          {reply.linkHref && (
            <Link href={href(reply.linkHref)} className={styles.more} onClick={onFollow}>
              {a.readMore}
            </Link>
          )}
        </>
      );
    case 'products':
      return (
        <>
          <p>{reply.exact ? a.found : a.closest}</p>
          <ul className={styles.products}>
            {reply.items.map((item) => {
              const p = localizeCard(item, locale);
              return (
                <li key={p.slug}>
                  <Link href={href(`/products/${p.slug}`)} onClick={onFollow}>
                    <span className={styles.photo}>
                      {p.imageUrl && (
                        <Image
                          src={p.imageUrl}
                          alt=""
                          fill
                          sizes="56px"
                          unoptimized={p.imageUrl.endsWith('.svg')}
                        />
                      )}
                    </span>
                    <span>
                      <span className={styles.name}>{p.name}</span>
                      <span className="num">
                        <Price
                          priceCents={p.priceCents}
                          wasPriceCents={p.wasPriceCents}
                          locale={locale}
                        />
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {reply.total > reply.items.length && (
            <Link href={href(shopPath(reply.filters))} className={styles.more} onClick={onFollow}>
              {format(a.seeAll, { count: reply.total })}
            </Link>
          )}
        </>
      );
  }
}

function Suggestions(props: { label: string; items: string[]; onPick: (q: string) => void }) {
  return (
    <div className={styles.suggestions}>
      <p>{props.label}</p>
      <ul>
        {props.items.map((q) => (
          <li key={q}>
            <button type="button" onClick={() => props.onPick(q)}>
              {q}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Contact(props: { phone: string | null; instagram: string | null; onFollow: () => void }) {
  const { t, href } = useI18n();
  const a = t.assistant;
  return (
    <p className={styles.contact}>
      {props.phone && <a href={telLink(props.phone)}>{format(a.call, { phone: props.phone })}</a>}
      {props.instagram && (
        <a href={props.instagram} target="_blank" rel="noreferrer">
          {a.instagram}
        </a>
      )}
      <Link href={href('/pages/about')} onClick={props.onFollow}>
        {a.contactPage}
      </Link>
    </p>
  );
}
