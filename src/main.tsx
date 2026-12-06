import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/inter-tight";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./styles.css";
import Home from "./pages/Home";
import Create from "./pages/Create";
import PublicPage from "./pages/Public";
import Desk from "./pages/Desk";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden>SI</span>
          Stand-In
        </Link>
        <nav>
          <Link to="/s/robin-demo">Demo</Link>
          <Link to="/new" className="btn btn-small">Build yours</Link>
        </nav>
      </header>
      <main>{children}</main>
      <footer className="footer">
        <p>
          Stand-In stores what you type (your handoff and the questions colleagues ask) in Netlify Database so the stand-in can answer and
          brief you. Don't paste passwords or secrets. Delete your stand-in from its desk at any time. Answers are generated through Netlify AI
          Gateway and can be wrong: when it matters, check with a person.
        </p>
        <p className="mono">Built for Netlify Unwrapped 2026 · Netlify Database + Netlify AI Gateway</p>
      </footer>
    </>
  );
}

function NotFound() {
  return (
    <section className="wrap narrow center pad">
      <h1>Nobody's at this desk.</h1>
      <p className="lede">That page doesn't exist.</p>
      <Link className="btn" to="/">Go home</Link>
    </section>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Shell>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/new" element={<Create />} />
          <Route path="/s/:slug" element={<PublicPage />} />
          <Route path="/s/:slug/desk" element={<Desk />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Shell>
    </BrowserRouter>
  </StrictMode>,
);
