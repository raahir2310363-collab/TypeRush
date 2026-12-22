import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./components/layout/Navbar";

// Pages
import HomePage from "./pages/HomePage";

import SoloPractice from "./pages/SoloPractice";

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-[#1a1530] text-white font-mono overflow-x-hidden">

        <Navbar />

        <div className="flex-1 flex flex-col relative">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/practice" element={<SoloPractice />} />

          </Routes>
        </div>

      </div>
    </BrowserRouter>
  );
}

export default App;