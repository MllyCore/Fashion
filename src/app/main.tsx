/* Three.js himoyasi ENG BOSHIDA — React dan oldin.
   three@0.187 da `position`/`scale` read-only; himoyasiz har qanday
   vektor xossa biriktirish butun sahifani yiqitadi. */
import "./three-himoya.ts";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import './styles.css';
import App from './App.tsx';

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
