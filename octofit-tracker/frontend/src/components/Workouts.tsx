import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type WorkoutSuggestion = { title: string; reason: string };

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<WorkoutSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const email = encodeURIComponent('mona@example.com');
    getJson<{ suggestions: WorkoutSuggestion[] }>(`/api/workouts/suggestions/${email}`)
      .then((data) => setSuggestions(data.suggestions))
      .catch(() => setError('Unable to load workout suggestions'))
      .finally(() => setLoading(false));
  }, []);

  return <section><h2 className="h4">Workout suggestions</h2>
    {loading && <p role="status">Loading workout suggestions...</p>}
    {!loading && error && <p role="alert">{error}</p>}
    {!loading && !error && suggestions.length === 0 && <p>No workout suggestions found.</p>}
    {!loading && !error && suggestions.length > 0 && <ul>{suggestions.map((suggestion, index) =>
      <li key={index}>{suggestion.title}: {suggestion.reason}</li>,
    )}</ul>}
  </section>;
}
