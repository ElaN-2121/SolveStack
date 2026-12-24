"use client";

import { useEffect, useState } from "react";
import { CATEGORY_LABELS, DIFFICULTY_LABELS } from "@/lib/challenge";
import type { ChallengeRecord } from "@/components/ChallengeForm";

export default function RecentSolves() {
  const [items, setItems] = useState<ChallengeRecord[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setItems(null);
    setError(false);
    fetch("/api/challenges/recent", { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("Could not load recent solves");
        return res.json() as Promise<ChallengeRecord[]>;
      })
      .then(setItems)
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attempt]);

  return (
    <section className="card stack">
      <h2>Recent solves</h2>
      {error ? (
        <><p role="alert" className="terminal-error">Couldn&apos;t load recent solves.</p>
          <button className="btn btn-ghost btn-sm" onClick={() => setAttempt(attempt + 1)}>Retry</button></>
      ) : items === null ? <p className="muted" aria-busy="true">Loading recent solves...</p>
        : items.length === 0 ? <p className="muted">No solves logged yet.</p>
        : <ul className="challenge-list">{items.map((item) => (
          <li className="challenge" key={item.id}>
            <strong>{item.title}</strong>
            <p className="muted small">
              {CATEGORY_LABELS[item.category]} · {DIFFICULTY_LABELS[item.difficulty]}
              {item.solvedAt && <> · <time dateTime={item.solvedAt}>{new Date(item.solvedAt).toLocaleDateString()}</time></>}
            </p>
          </li>
        ))}</ul>}
    </section>
  );
}
