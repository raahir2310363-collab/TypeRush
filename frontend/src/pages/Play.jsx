import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

const primary = "rounded-lg bg-fuchsia-400 px-5 py-3 font-bold text-[#1a1530] hover:bg-fuchsia-300 disabled:opacity-50";
const secondary = "rounded-lg border border-white/20 px-5 py-3 hover:bg-white/10";
const field = "w-full rounded-lg bg-black/25 border border-white/15 px-4 py-3 outline-none focus:border-fuchsia-400";
const panel = "mx-auto my-10 w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-7 space-y-5";

export function Login({ onLogin }) {
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    const credentials = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    try {
      const { data } = await api.post(signup ? "/play/register" : "/play/login", credentials);
      onLogin(data.name);
      navigate("/multiplayer", { replace: true });
    } catch (e) {
      setError(({401: "Incorrect username or password.", 409: "That username is taken.",
        400: "Check your username and password."})[e.response?.status] || "Cannot reach TypeRush. Try again.");
      setBusy(false);
    }
  }

  return <form className={panel} onSubmit={submit}>
    <h1 className="text-3xl font-bold">{signup ? "Create account" : "Log in"}</h1>
    <p className="text-gray-300 text-sm">Use a local TypeRush account to race another player.</p>
    <label className="block">Username
      <input className={field} name="name" autoComplete="username" required pattern="[a-zA-Z0-9_]{3,20}" placeholder="Your racing name" />
      <small className="text-gray-400">3–20 letters, digits or underscores</small>
    </label>
    <label className="block">Password
      <input className={field} name="password" type="password" autoComplete={signup ? "new-password" : "current-password"}
        required minLength={8} maxLength={128} placeholder="At least 8 characters" />
    </label>
    {error && <p role="alert" className="text-rose-300">{error}</p>}
    <button className={primary + " w-full"} disabled={busy}>{busy ? "Please wait…" : signup ? "Create account" : "Log in"}</button>
    <button type="button" disabled={busy} className="text-fuchsia-300 hover:underline"
      onClick={() => { setSignup(!signup); setError(""); }}>
      {signup ? "Already registered? Log in" : "New here? Create account"}
    </button>
  </form>;
}

const command = (action, code, typed, stats) =>
  api.post("/play/race", { action, code, typed, ...stats }, { timeout: 5000 }).then(r => r.data);

export function Multiplayer({ player, onLogin }) {
  const [room, setRoom] = useState(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const input = useRef(null);
  const stats = useRef({ attempts: 0, mistakes: 0 });
  const latest = useRef("");
  const roomCode = room?.code;
  const winner = room?.winner;
  const active = room && !room.waiting && room.elapsed >= 0 && !winner;

  useEffect(() => {
    if (active) input.current?.focus();
  }, [active]);

  useEffect(() => {
    if (!roomCode || winner) return;
    let cancelled = false, timer;
    async function tick() {
      try {
        const next = await command("progress", roomCode, latest.current, stats.current);
        if (cancelled) return;
        setRoom(next);
        setError("");
        timer = setTimeout(tick, next.waiting ? 800 : 220);
      } catch (e) {
        if (cancelled) return;
        if (e.response?.status === 401) return onLogin("");
        if (e.response?.status === 404) {
          setRoom(null);
          setError("Room expired. Start a new match.");
          return;
        }
        setError("Reconnecting…");
        timer = setTimeout(tick, 1500);
      }
    }
    tick();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [roomCode, winner, onLogin]);

  async function enter(action) {
    setBusy(true);
    setError("");
    try {
      const next = await command(action, action === "leave" ? roomCode : code);
      stats.current = { attempts: 0, mistakes: 0 };
      latest.current = "";
      setTyped("");
      setRoom(action === "leave" ? null : next);
    } catch (e) {
      if (e.response?.status === 401) onLogin("");
      setError(e.response?.status === 404 ? "Room unavailable. Check the code." : "Could not connect. Try again.");
    } finally { setBusy(false); }
  }

  if (!player) return <Login onLogin={onLogin} />;
  const message = error && <p role="alert" className="text-rose-300">{error}</p>;
  if (!room) return <main className={panel}>
    <p className="text-fuchsia-300">MULTIPLAYER / 1 vs 1</p>
    <h1 className="text-3xl font-bold">Typing race</h1>
    <p className="text-gray-300">First to type all 25 words correctly wins. Both players get the same words.</p>
    <button className={primary + " w-full"} disabled={busy} onClick={() => enter("quick")}>Quick match</button>
    <button className={secondary + " w-full"} disabled={busy} onClick={() => enter("create")}>Create private room</button>
    <form className="flex gap-2" onSubmit={e => { e.preventDefault(); enter("join"); }}>
      <input className={field} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
        aria-label="Room code" placeholder="6-digit code" value={code} onChange={e => setCode(e.target.value)} />
      <button className={secondary} disabled={busy}>Join</button>
    </form>
    {message}
  </main>;

  const title = winner ? (winner === player ? "You won!" : winner + " won") : room.waiting ?
    "Waiting for a rival…" : active ? "Go!" : "Starting in " + Math.ceil(-room.elapsed / 1000);
  return <main className="w-full max-w-4xl mx-auto p-5 space-y-6">
    <div className="flex items-center justify-between">
      <span className="text-gray-300">Room <strong className="text-amber-300 tracking-widest">{roomCode}</strong></span>
      <button disabled={busy} className={secondary} onClick={() => enter("leave")}>{winner ? "Back to lobby" : "Leave room"}</button>
    </div>
    <h1 aria-live="polite" className="text-3xl font-bold text-fuchsia-300">{title}</h1>
    {room.waiting && <p>Share the room code with another signed-in player.</p>}
    {Object.entries(room.progress).map(([name, count]) => (
      <section key={name}>
        <div className="flex justify-between mb-2">
          <span>{name}{name === player && " (you)"}</span>
          <span>{room.elapsed > 0 ? Math.round(count * 12000 / room.elapsed) : 0} WPM {room.ranked && room.accuracy[name] != null && " · " + room.accuracy[name].toFixed(1) + "%"}</span>
        </div>
        <div className="h-3 rounded-full bg-white/10 overflow-hidden">
          <div className={"h-full transition-all " + (name === player ? "bg-fuchsia-400" : "bg-emerald-400")}
            style={{width: (count * 100 / room.text.length) + "%"}} />
        </div>
      </section>
    ))}
    {active && <>
      <div className="text-2xl leading-relaxed text-gray-400 break-words" onClick={() => input.current?.focus()}>
        {room.text.split("").map((ch, i) => <span key={i} className={i === typed.length ?
          "border-l-2 border-fuchsia-400 text-white" : i >= typed.length ? "" :
          typed[i] === ch ? "text-emerald-300" : "bg-rose-500/50 text-white"}>{ch}</span>)}
      </div>
      <input ref={input} aria-label="Type the race text" className={field} autoComplete="off" spellCheck={false}
        autoCapitalize="none" autoCorrect="off" onPaste={e => e.preventDefault()} onDrop={e => e.preventDefault()}
        maxLength={room.text.length} value={typed} onChange={e => {
          const next = e.target.value;
          const added = e.nativeEvent.data;
          if (added && e.nativeEvent.inputType?.startsWith("insert")) {
            const offset = e.target.selectionStart - added.length;
            for (let i = 0; i < added.length; i++) {
              stats.current.attempts++;
              if (added[i] !== room.text[offset + i]) stats.current.mistakes++;
            }
          }
          latest.current = next;
          setTyped(latest.current);
          if (latest.current === room.text) command("progress", roomCode, latest.current, stats.current).catch(() => {});
        }} />
      { !room.text.startsWith(typed) && <p className="text-rose-300">Correct the highlighted characters to continue.</p> }
    </>}
    {winner && <p className="text-gray-300">
      {room.ranked ? "Scores above 0 WPM saved automatically. " : "Unranked match. "}
      <Link className="text-fuchsia-300 underline" to="/leaderboard">View leaderboard</Link>
    </p>}
    {winner && <button className={primary} disabled={busy} onClick={() => enter("quick")}>Race again</button>}
    {message}
  </main>;
}