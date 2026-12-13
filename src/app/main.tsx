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
  </StrictMode>,
);

/* PWA — service worker (dastur sifatida o'rnatish uchun) */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* SW ro'yxatdan o'tmasa — ilova oddiy rejimda ishlayveradi */
    });
  });
}
