/* 3D himoyasi — React dan OLDIN yuklanishi shart.
   `Object.assign` ni THREE Object3D uchun xavfsiz qiladi. */
import './three-himoya.ts';
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import './styles.css';
import App from './App.tsx';

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
