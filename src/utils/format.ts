/** 12 340 ko'rinishidagi raqam */
export const fmtNum = (n: number) => Math.round(n).toLocaleString("en-US");

/** Partiya yoshi: "35 daq", "2 soat 14 daq", "3 kun 20 soat" */
export function fmtAge(createdAt: number, now = Date.now()): string {
  const mins = Math.max(0, Math.floor((now - createdAt) / 60000));
  if (mins < 60) return `${mins} daq`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} soat ${mins % 60} daq`;
  const days = Math.floor(hours / 24);
  return `${days} kun ${hours % 24} soat`;
}
