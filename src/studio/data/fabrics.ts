/**
 * ATELIER.OS — Matolar palitrasi
 * ===============================
 * To'qimachilik sanoati uchun real mato ranglari.
 * Yagona rang manbai — qolgan UI monoxrom.
 */

export interface MatoRangi {
  nom: string;
  nomUz: string;
  hex: string;
  guruh: "neytral" | "tuproq" | "sovuq" | "issiq" | "chuqur" | "yorqin";
  kodi?: string;
}

export const MATO_PALITRASI: MatoRangi[] = [
  /* ── Neytral (oq → qora) ── */
  { nom: "Optic White", nomUz: "Oq", hex: "#fafafa", guruh: "neytral", kodi: "N-01" },
  { nom: "Chalk", nomUz: "Bo'r", hex: "#f2f0eb", guruh: "neytral", kodi: "N-02" },
  { nom: "Ecru", nomUz: "Krem", hex: "#e8e0d2", guruh: "neytral", kodi: "N-03" },
  { nom: "Oat", nomUz: "Suli", hex: "#d6c9b4", guruh: "neytral", kodi: "N-04" },
  { nom: "Stone", nomUz: "Tosh", hex: "#b5afa4", guruh: "neytral", kodi: "N-05" },
  { nom: "Ash", nomUz: "Kul", hex: "#9a958d", guruh: "neytral", kodi: "N-06" },
  { nom: "Slate", nomUz: "Shifer", hex: "#6e6a66", guruh: "neytral", kodi: "N-07" },
  { nom: "Graphite", nomUz: "Grafit", hex: "#404040", guruh: "neytral", kodi: "N-08" },

  /* ── Tuproq ── */
  { nom: "Sand", nomUz: "Qum", hex: "#cbb894", guruh: "tuproq", kodi: "E-01" },
  { nom: "Camel", nomUz: "Tuya", hex: "#a8825a", guruh: "tuproq", kodi: "E-02" },
  { nom: "Cognac", nomUz: "Konyak", hex: "#8a5a35", guruh: "tuproq", kodi: "E-03" },
  { nom: "Clay", nomUz: "Loy", hex: "#b3714f", guruh: "tuproq", kodi: "E-04" },
  { nom: "Terracotta", nomUz: "Terrakota", hex: "#9c5f47", guruh: "tuproq", kodi: "E-05" },
  { nom: "Rust", nomUz: "Zang", hex: "#8c4429", guruh: "tuproq", kodi: "E-06" },
  { nom: "Olive", nomUz: "Zaytun", hex: "#6b7045", guruh: "tuproq", kodi: "E-07" },

  /* ── Sovuq ── */
  { nom: "Mist", nomUz: "Tuman", hex: "#c5cdd1", guruh: "sovuq", kodi: "C-01" },
  { nom: "Powder", nomUz: "Pudra ko'k", hex: "#a8bccb", guruh: "sovuq", kodi: "C-02" },
  { nom: "Denim", nomUz: "Jinsi", hex: "#4a6684", guruh: "sovuq", kodi: "C-03" },
  { nom: "Indigo", nomUz: "Indigo", hex: "#2f4858", guruh: "sovuq", kodi: "C-04" },
  { nom: "Teal", nomUz: "Feruza", hex: "#2f5f66", guruh: "sovuq", kodi: "C-05" },
  { nom: "Sage", nomUz: "Yalpiz", hex: "#8ba394", guruh: "sovuq", kodi: "C-06" },
  { nom: "Forest", nomUz: "O'rmon", hex: "#2d4235", guruh: "sovuq", kodi: "C-07" },
  { nom: "Navy", nomUz: "Ko'k", hex: "#1e2d45", guruh: "sovuq", kodi: "C-08" },

  /* ── Issiq ── */
  { nom: "Blush", nomUz: "Pushti", hex: "#d8b3ab", guruh: "issiq", kodi: "W-01" },
  { nom: "Rose", nomUz: "Atirgul", hex: "#b8766e", guruh: "issiq", kodi: "W-02" },
  { nom: "Coral", nomUz: "Marjon", hex: "#c96f5a", guruh: "issiq", kodi: "W-03" },
  { nom: "Marigold", nomUz: "Zarhal", hex: "#d69a2d", guruh: "issiq", kodi: "W-04" },
  { nom: "Mustard", nomUz: "Xantal", hex: "#b89440", guruh: "issiq", kodi: "W-05" },
  { nom: "Ochre", nomUz: "Oxra", hex: "#a67c1f", guruh: "issiq", kodi: "W-06" },

  /* ── Chuqur ── */
  { nom: "Burgundy", nomUz: "Bordo", hex: "#5c1e28", guruh: "chuqur", kodi: "D-01" },
  { nom: "Oxblood", nomUz: "Qon-qizil", hex: "#4a1418", guruh: "chuqur", kodi: "D-02" },
  { nom: "Plum", nomUz: "Olu", hex: "#4a2c4a", guruh: "chuqur", kodi: "D-03" },
  { nom: "Espresso", nomUz: "Qahva", hex: "#3a2a20", guruh: "chuqur", kodi: "D-04" },
  { nom: "Ink", nomUz: "Siyoh", hex: "#121212", guruh: "chuqur", kodi: "D-05" },
  { nom: "Midnight", nomUz: "Yarim tun", hex: "#0f1720", guruh: "chuqur", kodi: "D-06" },

  /* ── Yorqin (print / aksent) ── */
  { nom: "Scarlet", nomUz: "Qizil", hex: "#c8322b", guruh: "yorqin", kodi: "B-01" },
  { nom: "Citrus", nomUz: "Limon", hex: "#d9a828", guruh: "yorqin", kodi: "B-02" },
  { nom: "Emerald", nomUz: "Zumrad", hex: "#1d7d3f", guruh: "yorqin", kodi: "B-03" },
  { nom: "Cobalt", nomUz: "Kobalt", hex: "#1d4ed8", guruh: "yorqin", kodi: "B-04" },
  { nom: "Magenta", nomUz: "Fuksiya", hex: "#a21caf", guruh: "yorqin", kodi: "B-05" },
  { nom: "Cyan", nomUz: "Havorang", hex: "#0e7490", guruh: "yorqin", kodi: "B-06" },
];

/** Guruhlar */
export const MATO_GURUHLARI: { kalit: MatoRangi["guruh"]; nom: string; tavsif: string }[] = [
  { kalit: "neytral", nom: "Neytral", tavsif: "Asosiy kiyim uchun" },
  { kalit: "tuproq",  nom: "Tuproq",  tavsif: "Tabiiy bo'yoqlar" },
  { kalit: "sovuq",   nom: "Sovuq",   tavsif: "Dengiz va shimol" },
  { kalit: "issiq",   nom: "Issiq",   tavsif: "Quyosh va issiqlik" },
  { kalit: "chuqur",  nom: "Chuqur",  tavsif: "Formal va kechki" },
  { kalit: "yorqin",  nom: "Yorqin",  tavsif: "Print va aksent" },
];

/** Hex bo'yicha mato topish */
export const matoTopish = (hex: string): MatoRangi | undefined =>
  MATO_PALITRASI.find((m) => m.hex.toLowerCase() === hex.toLowerCase());

/** Guruh bo'yicha ranglar */
export const guruhRanglari = (guruh: MatoRangi["guruh"]): MatoRangi[] =>
  MATO_PALITRASI.filter((m) => m.guruh === guruh);
