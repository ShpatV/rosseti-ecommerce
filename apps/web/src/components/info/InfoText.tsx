import styles from './InfoText.module.css';

type Block =
  { kind: 'h'; text: string } | { kind: 'ul'; items: string[] } | { kind: 'p'; text: string };

/** "## " headings, "- " lists, blank-line paragraphs. Everything renders as text. */
export function parseInfoText(text: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: 'p', text: para.join(' ') });
    para = [];
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      flush();
    } else if (line.startsWith('## ')) {
      flush();
      blocks.push({ kind: 'h', text: line.slice(3).trim() });
    } else if (line.startsWith('- ')) {
      flush();
      const last = blocks.at(-1);
      const item = line.slice(2).trim();
      if (last?.kind === 'ul') last.items.push(item);
      else blocks.push({ kind: 'ul', items: [item] });
    } else {
      para.push(line);
    }
  }
  flush();
  return blocks;
}

export function InfoText({ text }: { text: string }) {
  return (
    <div className={styles.prose}>
      {parseInfoText(text).map((b, i) =>
        b.kind === 'h' ? (
          <h2 key={i}>{b.text}</h2>
        ) : b.kind === 'ul' ? (
          <ul key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{b.text}</p>
        ),
      )}
    </div>
  );
}
