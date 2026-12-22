import React from "react";
import { Link } from "react-router-dom";

const Navbar = () => {
  return (
    <nav className="w-full py-8 px-12 flex items-center text-gray-500 font-mono select-none z-50 relative">
      {/* Logo */}
      <div className="flex-1">
        <Link to="/" className="text-3xl font-bold text-gray-200 hover:text-fuchsia-400 transition inline-flex items-center gap-2">
          <span className="text-fuchsia-400">Type</span>Rush
        </Link>
      </div>

      {/* Nav Links */}
      <div className="hidden md:flex items-center gap-8 mr-8 text-lg font-bold tracking-wide">
        <Link to="/" className="hover:text-gray-100 transition flex items-center gap-2">
          <span className="text-fuchsia-400">⌨</span> practice
        </Link>
        <Link to="/practice?mode=code" className="hover:text-gray-100 transition flex items-center gap-2">
          <span className="text-green-400">{`</>`}</span> code
        </Link>
      </div>
    </nav>
  );
};

export default Navbar;