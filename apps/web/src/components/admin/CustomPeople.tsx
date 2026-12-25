import type { Person } from '@/lib/custom-made';
import own from './Custom.module.css';

/** Who gets which size, for a company or team order, with the totals per size. */
export function CustomPeople({ people }: { people: Person[] }) {
  const sizes = new Map<string, number>();
  for (const p of people) sizes.set(p.size, (sizes.get(p.size) ?? 0) + p.quantity);
  return (
    <div className={own.people}>
      <h2>People and sizes</h2>
      <p>{[...sizes].map(([size, n]) => `${size} × ${n}`).join(', ')}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Size</th>
            <th scope="col">Pieces</th>
          </tr>
        </thead>
        <tbody>
          {people.map((p, i) => (
            <tr key={i}>
              <td>{p.name}</td>
              <td>{p.size}</td>
              <td>{p.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
