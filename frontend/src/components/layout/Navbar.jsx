import React from "react";
import { Link, NavLink } from "react-router-dom";

const navStyle = ({ isActive }) => isActive ? "text-fuchsia-300" : "text-gray-300 hover:text-white";

export default function Navbar({ player, logout }) {
  return (
    <nav className="flex flex-wrap items-center gap-5 px-5 md:px-12 py-6 font-mono relative z-50">
      <Link to="/" className="mr-auto text-3xl font-bold text-gray-200">
        <span className="text-fuchsia-400">Type</span>Rush
      </Link>
      <div className="order-last lg:order-none flex flex-wrap gap-4 md:gap-7 text-sm md:text-base font-bold">
        <NavLink to="/" className={navStyle}>practice</NavLink>
        <NavLink to="/practice?mode=code" className={navStyle}>code</NavLink>
        <NavLink to="/multiplayer" className={navStyle}>multiplayer</NavLink>
        <Link to="/leaderboard" className="text-amber-300 hover:text-amber-100">leaderboard</Link>
      </div>
      {player ? <>
        <span className="text-emerald-300">{player}</span>
        <button onClick={logout} className="text-gray-300 hover:text-white">log out</button>
      </> : <Link className="rounded-lg border border-fuchsia-400/60 px-4 py-2 text-fuchsia-300" to="/login">log in</Link>}
    </nav>
  );
}