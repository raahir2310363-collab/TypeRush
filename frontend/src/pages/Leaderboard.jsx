import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

export function SubmitScore({ wpm, accuracy, mode }) {
  const navigate = useNavigate();
  const [name, setName] = useState(() => localStorage.getItem("rushName") || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    try {
      await api.post("/leaderboard", {
        name: name.trim(), wpm: Math.round(wpm), accuracy: Math.round(accuracy * 10) / 10, mode
      });
    } catch (err) {
      setError(err.response?.status === 400
        ? "Use letters, numbers, spaces, dots, underscores or hyphens."
        : "Could not save your score. Try again.");
      setBusy(false);
      return;
    }
    try { localStorage.setItem("rushName", name.trim()); } catch {}
    navigate("/leaderboard");
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center justify-center gap-3 mb-6">
      {wpm > 0 && <>
        <input value={name} onChange={e => setName(e.target.value)} maxLength={24}
          placeholder="Display name" aria-label="Leaderboard display name" required
          className="rounded-lg px-3 py-2 bg-white/10 text-white focus:outline-fuchsia-400" />
        <button disabled={busy || !name.trim()} className="rounded-lg bg-fuchsia-400 text-gray-950 px-4 py-2 font-bold disabled:opacity-50">
          {busy ? "Saving..." : "Post score"}
        </button>
      </>}
      <Link className="text-amber-300 hover:underline" to="/leaderboard">Leaderboard</Link>
      {error && <p role="alert" className="w-full text-center text-rose-300">{error}</p>}
    </form>
  );
}

function Champion({ entry, today = false }) {
  return (
    <article className="rounded-2xl bg-[#241d42] border border-violet-400/20 p-4 sm:p-5 space-y-2">
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none"
        stroke={today ? "#ff9500" : "#f8b400"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {today ? <path d="M12 2c1 5 7 7 7 13a7 7 0 1 1-14 0c0-2 1-4 2-5 0 3 2 4 3 3 3-3-2-5 2-11Z"/> :
          <path d="M6 3h12v6a6 6 0 0 1-12 0V3ZM6 5H2v2a5 5 0 0 0 5 5m11-7h4v2a5 5 0 0 1-5 5m-5 3v4m-5 3v-1a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1Z"/>}
      </svg>
      <h2 className="text-sm text-gray-300">{today ? "Today's top scorer" : "All-time champion"}</h2>
      <p className="text-lg font-semibold break-all">{entry?.name || "No scores yet"}</p>
      <p className={"text-xl sm:text-2xl font-semibold " + (today ? "text-emerald-400" : "text-amber-300")}>
        {entry?.wpm ?? "—"} WPM
      </p>
      <p className="text-sm text-gray-300">{entry ? entry.accuracy.toFixed(1) + "%" : "—"} accuracy</p>
    </article>
  );
}

const periods = { today: "Today", week: "This week", allTime: "All time" };

export default function Leaderboard() {
  const [period, setPeriod] = useState("allTime");
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const result = await api.get("/leaderboard", { signal: controller.signal, timeout: 10000 });
        setData(result.data);
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    refresh();
    const timer = setInterval(refresh, 10000);
    return () => { controller.abort(); clearInterval(timer); };
  }, []);

  const rows = data?.[period] || [];
  return (
    <main className="mx-auto w-full max-w-4xl px-3 pb-12 font-sans">
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-2xl font-semibold">Leaderboard</h1>
        <Link to="/multiplayer" className="text-fuchsia-300 hover:underline">Join a race &rarr;</Link>
      </div>
      <section className="text-gray-100">
        {failed && <p role="alert" className="text-rose-300">Could not refresh scores. Retrying in 10 seconds.</p>}
        {!data && !failed && <p>Loading scores…</p>}
        {data && <>
          <div className="grid grid-cols-2 gap-3">
            <Champion today entry={data.today[0]} />
            <Champion entry={data.allTime[0]} />
          </div>
          <div className="flex gap-1 my-5 text-sm font-semibold" role="group" aria-label="Ranking period">
            {Object.entries(periods).map(([key, label]) =>
              <button key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}
                className={"rounded-full px-3 sm:px-4 py-2 " + (period === key ? "bg-fuchsia-400/20 text-fuchsia-200" : "text-gray-400 hover:bg-violet-400/10")}>
                {label}
              </button>)}
          </div>
          <table className="w-full text-left text-sm tabular-nums" aria-label={periods[period] + " rankings"}>
            <thead><tr>
              <th className="font-normal py-2 w-1/6">Rank</th>
              <th className="font-normal">Player</th>
              <th className="font-normal text-right">WPM</th>
              <th className="font-normal text-right pl-2">Accuracy</th>
            </tr></thead>
            <tbody>
              {rows.map((row, i) => <tr key={row.name} className="border-t border-violet-400/20 hover:bg-violet-400/10">
                <td className="py-2">{i < 3 ? <span role="img" aria-label={"Rank " + (i + 1)}>{["🥇","🥈","🥉"][i]}</span> : i + 1}</td>
                <th scope="row" className="font-semibold break-all pr-2">{row.name}</th>
                <td className="text-right font-semibold">{row.wpm}</td>
                <td className="text-right">{row.accuracy.toFixed(1)}%</td>
              </tr>)}
            </tbody>
          </table>
          {!rows.length && <p className="border-t border-violet-400/20 py-7 text-center text-gray-300">No scores yet. Finish a race to get ranked automatically.</p>}
          <p className="mt-5 text-xs text-gray-400">Best WPM per player across all modes. Accuracy breaks ties. Weeks start Monday in Dhaka.</p>
        </>}
      </section>
    </main>
  );
}
