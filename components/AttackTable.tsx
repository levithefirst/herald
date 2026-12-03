import run from "@/docs/attacks.json";
import { outOf, ranOn, score, totals, type AttackRun } from "@/lib/attacks";

/**
 * The measured attack table. Every number is computed from docs/attacks.json, the raw results of scripts/attacks.ts
 * (five attacks, three tries each, against a naive API-key gate and against Herald on testnet). Nothing is typed in.
 */
export function AttackTable({ data = run as unknown as AttackRun }: { data?: AttackRun }) {
  const t = totals(data);
  const errors = t.naive.errors + t.herald.errors;
  const cell = (s: ReturnType<typeof score>) => (
    <td className={`tnum ${s.blocked === s.attempts ? "" : "atk-bad"}`}>
      {outOf(s)}
      {s.blocked === s.attempts ? "" : <span className="atk-note"> got in</span>}
    </td>
  );
  return (
    <div className="atk" data-testid="attack-table">
      <table>
        <thead>
          <tr>
            <th scope="col">Attack, tried {data.meta.runsPerAttack} times each</th>
            <th scope="col">Naive API-key gate: blocked</th>
            <th scope="col">Herald on testnet: blocked</th>
          </tr>
        </thead>
        <tbody>
          {data.attacks.map((a) => (
            <tr key={a.id}>
              <th scope="row">
                {a.label}
                <span className="atk-what">{a.what}</span>
              </th>
              {cell(score(a.naive))}
              {cell(score(a.herald))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">All five</th>
            {cell(t.naive)}
            {cell(t.herald)}
          </tr>
        </tfoot>
      </table>
      <ul className="atk-foot">
        <li>Blocked means the attacker did not get the protected content.</li>
        <li>The naive gate is what most APIs run today: a table of API keys, one of them revoked. It checks that the key exists and nothing else. It is a small server written for this test, in scripts/attacks.ts.</li>
        <li>The stolen badge row uses Herald&apos;s demo runner, which signs a real testnet payment from a different wallet than the badge&apos;s. Herald refuses it and no money moves.</li>
        <li>
          Not covered: a copied pass. A pass is a ticket, so whoever holds one can use it until it expires or runs out (15 minutes or 50 requests), and it stops working if the badge is revoked.
        </li>
        <li className="tnum">
          Run on {ranOn(data)} against {data.meta.base}, {errors === 0 ? "with no errored attempts" : `with ${errors} errored attempts, not counted`}. Raw results: docs/attacks.json. Run it again with <code className="font-mono">pnpm attacks</code>.
        </li>
      </ul>
    </div>
  );
}
