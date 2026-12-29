import React, { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./components/layout/Navbar";
import HomePage from "./pages/HomePage";
import SoloPractice from "./pages/SoloPractice";
import Leaderboard from "./pages/Leaderboard";
import { Login, Multiplayer } from "./pages/Play";
import api from "./services/api";

function App() {
  const [player, setPlayer] = useState(null);
  useEffect(() => {
    let mounted = true;
    api.get("/play/me", { timeout: 5000 }).then(({ data }) => {
      if (mounted) setPlayer(data.name || "");
    }).catch(() => { if (mounted) setPlayer(""); });
    return () => { mounted = false; };
  }, []);

  async function logout() {
    try {
      await api.post("/play/logout", {});
      setPlayer("");
    } catch {
      window.alert("Could not log out. Please try again.");
    }
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-[#1a1530] text-white font-mono overflow-x-hidden">
        <Navbar player={player} logout={logout} />
        <div className="flex-1 flex flex-col relative">
          <Routes>
            <Route path="/login" element={player ? <Navigate to="/multiplayer" replace /> : <Login onLogin={setPlayer} />} />
            <Route path="/multiplayer" element={player !== null && <Multiplayer key={player} player={player} onLogin={setPlayer} />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/" element={<HomePage />} />
            <Route path="/practice" element={<SoloPractice />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;