import { words } from './text.js';

/**
 * Learns from example questions which topic a new one is about: a softmax
 * (logistic) regression on words and pieces of words, so "porosia", "porosin"
 * and "porosit" look alike without a dictionary. Pure and in memory; a thousand
 * examples train in well under a second, and a question takes a fraction of a
 * millisecond.
 */

export interface Example {
  text: string;
  label: string;
}

export interface Guess {
  label: string;
  /** 0 to 1. */
  confidence: number;
}

/** Position of a feature and its weight in one text. */
type Vector = { at: Uint32Array; value: Float64Array };

const EPOCHS = 60;
const RATE = 5;
const DECAY = 1e-5;

function* features(text: string): Generator<string> {
  const list = words(text);
  for (const [i, w] of list.entries()) {
    yield `w ${w}`;
    if (i) yield `w ${list[i - 1]} ${w}`;
    const padded = ` ${w} `;
    for (let n = 2; n <= 4; n += 1) {
      for (let s = 0; s + n <= padded.length; s += 1) yield `c ${padded.slice(s, s + n)}`;
    }
  }
}

function count(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const f of features(text)) counts.set(f, (counts.get(f) ?? 0) + 1);
  return counts;
}

export class QuestionClassifier {
  private constructor(
    private readonly labels: string[],
    private readonly index: Map<string, number>,
    /** How telling a feature is: rare ones count for more. */
    private readonly idf: Float64Array,
    /** One row of label weights per feature, and a last row for the bias. */
    private readonly weights: Float64Array,
  ) {}

  /** Lets other requests through between rounds: training must not hold up the shop. */
  static async train(examples: Example[]): Promise<QuestionClassifier> {
    const labels = [...new Set(examples.map((e) => e.label))];
    const labelOf = new Map(labels.map((l, i) => [l, i]));
    const counted = examples.map((e) => count(e.text));

    const index = new Map<string, number>();
    const seenIn: number[] = [];
    for (const counts of counted) {
      for (const f of counts.keys()) {
        const at = index.get(f) ?? index.size;
        index.set(f, at);
        seenIn[at] = (seenIn[at] ?? 0) + 1;
      }
    }
    const idf = Float64Array.from(seenIn, (n) => Math.log((1 + examples.length) / (1 + n)) + 1);
    const model = new QuestionClassifier(
      labels,
      index,
      idf,
      new Float64Array((index.size + 1) * labels.length),
    );

    const set = counted.map((counts, i) => ({
      vector: model.vector(counts),
      label: labelOf.get(examples[i]!.label)!,
    }));
    // Always the same order, so every server learns the same model.
    let seed = 1;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let epoch = 0; epoch < EPOCHS; epoch += 1) {
      for (let i = set.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [set[i], set[j]] = [set[j]!, set[i]!];
      }
      const rate = RATE / (1 + epoch * 0.2);
      for (const { vector, label } of set) model.learn(vector, label, rate);
      await new Promise((resolve) => setImmediate(resolve));
    }
    return model;
  }

  /** Every topic, the likeliest first. */
  classify(text: string): Guess[] {
    if (!this.labels.length) return [];
    const p = this.probabilities(this.vector(count(text)));
    return this.labels
      .map((label, i) => ({ label, confidence: p[i]! }))
      .sort((a, b) => b.confidence - a.confidence);
  }

  private vector(counts: Map<string, number>): Vector {
    const known = [...counts].flatMap(([f, n]) => {
      const at = this.index.get(f);
      return at === undefined ? [] : [{ at, value: (1 + Math.log(n)) * this.idf[at]! }];
    });
    const length = Math.hypot(...known.map((k) => k.value)) || 1;
    return {
      at: Uint32Array.from(known, (k) => k.at),
      value: Float64Array.from(known, (k) => k.value / length),
    };
  }

  private probabilities({ at, value }: Vector): Float64Array {
    const k = this.labels.length;
    const bias = this.index.size * k;
    const scores = this.weights.slice(bias, bias + k);
    for (let i = 0; i < at.length; i += 1) {
      const row = at[i]! * k;
      for (let c = 0; c < k; c += 1) scores[c]! += this.weights[row + c]! * value[i]!;
    }
    const top = Math.max(...scores);
    let sum = 0;
    for (let c = 0; c < k; c += 1) sum += scores[c] = Math.exp(scores[c]! - top);
    for (let c = 0; c < k; c += 1) scores[c]! /= sum;
    return scores;
  }

  private learn(vector: Vector, label: number, rate: number) {
    const k = this.labels.length;
    const p = this.probabilities(vector);
    p[label]! -= 1;
    const bias = this.index.size * k;
    for (let c = 0; c < k; c += 1) this.weights[bias + c]! -= rate * 0.1 * p[c]!;
    for (let i = 0; i < vector.at.length; i += 1) {
      const row = vector.at[i]! * k;
      const step = rate * vector.value[i]!;
      for (let c = 0; c < k; c += 1) {
        this.weights[row + c]! -= step * p[c]! + rate * DECAY * this.weights[row + c]!;
      }
    }
  }
}
