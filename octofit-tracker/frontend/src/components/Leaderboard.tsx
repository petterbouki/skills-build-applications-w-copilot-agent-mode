import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type LeaderboardEntry = {
  teamName: string;
  totalPoints: number;
  rank: number;
};

export default function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;

    getJson<{ leaderboard: LeaderboardEntry[] }>('/api/leaderboard')
      .then(({ leaderboard: results }) => {
        if (active) setLeaderboard(results);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Leaderboard</h2>
        <p>Compare team point totals.</p>
        {loading ? (
          <p role="status">Loading leaderboard...</p>
        ) : error ? (
          <p role="alert">Unable to load leaderboard.</p>
        ) : leaderboard.length === 0 ? (
          <p>No leaderboard entries yet.</p>
        ) : (
          <ol className="list-group list-group-numbered">
            {leaderboard.map((entry, index) => (
              <li className="list-group-item" key={`${entry.rank}-${entry.teamName}-${index}`}>
                Rank {entry.rank}: <strong>{entry.teamName}</strong> - {entry.totalPoints} points
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
