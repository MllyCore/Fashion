#!/usr/bin/env node
/**
 * Turns docs/openapi.yaml into a readable web page and copies the specification itself,
 * so the API can be shared as links:
 *
 *   dist/api-docs.html   the page (served at /api-docs)
 *   dist/api-docs.css    its stylesheet
 *   dist/openapi.yaml    the specification (served at /openapi.yaml)
 *
 * Run after the front-end build:  node docs/build-api-docs.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";
import { Marked } from "marked";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const outDir = path.join(root, "dist");
const spec = load(fs.readFileSync(path.join(here, "openapi.yaml"), "utf8"));
const parser = new Marked();

const esc = (value) =>
  String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const md = (text) => (text ? parser.parse(text) : "");
const resolve = (node) => {
  if (node?.$ref) {
    const parts = node.$ref.replace(/^#\//, "").split("/");
    let target = spec;
    for (const part of parts) target = target?.[part];
    return target ?? {};
  }
  return node ?? {};
};

/** One table row per field; nested objects are indented under their parent. */
function schemaRows(schema, name = "", required = [], depth = 0) {
  const rows = [];
  const s = resolve(schema);
  if (s.type === "object" || s.properties) {
    const req = s.required ?? [];
    for (const [key, raw] of Object.entries(s.properties ?? {})) {
      const field = resolve(raw);
      const label = name ? `${name}.${key}` : key;
      const rules = [];
      if (field.enum) rules.push(`one of: ${field.enum.map((v) => `\`${v}\``).join(", ")}`);
      if (field.const !== undefined) rules.push(`always \`${field.const}\``);
      if (field.pattern) rules.push(`pattern \`${field.pattern}\``);
      if (field.format) rules.push(`format ${field.format}`);
      for (const [rule, text] of [
        ["minLength", "min length"],
        ["maxLength", "max length"],
        ["minimum", "min"],
        ["maximum", "max"],
        ["exclusiveMinimum", "greater than"],
        ["minItems", "min items"],
        ["maxItems", "max items"],
      ]) {
        if (field[rule] !== undefined) rules.push(`${text} ${field[rule]}`);
      }
      const type = field.type === "array" ? `array of ${resolve(field.items).type ?? "values"}` : (field.type ?? "");
      rows.push({
        name: label,
        depth,
        type,
        required: req.includes(key),
        rules: rules.join("; "),
        description: field.description ?? "",
      });
      if (field.type === "object" || field.properties) rows.push(...schemaRows(field, label, req, depth + 1));
      if (field.type === "array") {
        const items = resolve(field.items);
        if (items.type === "object" || items.properties) rows.push(...schemaRows(items, `${label}[]`, [], depth + 1));
      }
    }
    if (s.additionalProperties === false && depth === 0) {
      rows.push({ name: "—", depth: 0, type: "", required: false, rules: "no other fields allowed", description: "" });
    }
  }
  return rows;
}

function schemaTable(schema) {
  const rows = schemaRows(schema);
  if (!rows.length) return "";
  const body = rows
    .map(
      (r) => `<tr>
        <td class="field" style="padding-left:${12 + r.depth * 18}px"><code>${esc(r.name)}</code></td>
        <td>${esc(r.type)}</td>
        <td>${r.required ? '<span class="req">required</span>' : ""}</td>
        <td>${r.rules ? `<span class="rules">${md(r.rules)}</span>` : ""}${md(r.description)}</td>
      </tr>`,
    )
    .join("\n");
  return `<table class="fields"><thead><tr><th>Field</th><th>Type</th><th></th><th>Rules and meaning</th></tr></thead><tbody>${body}</tbody></table>`;
}

function operationHtml(method, url, op) {
  const id = `${method}-${url}`.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  let html = `<section class="op" id="${id}">
    <h3><span class="method ${method}">${method.toUpperCase()}</span><code>${esc(url)}</code></h3>
    <p class="summary">${esc(op.summary ?? "")}</p>
    ${md(op.description)}`;

  if (op.parameters?.length) {
    html += `<h4>Parameters</h4><table class="fields"><thead><tr><th>Name</th><th>In</th><th>Required</th><th>Meaning</th></tr></thead><tbody>`;
    for (const p of op.parameters) {
      const s = resolve(p.schema ?? {});
      const extra = s.enum ? ` One of: ${s.enum.map((v) => `<code>${esc(v)}</code>`).join(", ")}.` : "";
      html += `<tr><td class="field"><code>${esc(p.name)}</code></td><td>${esc(p.in)}</td><td>${p.required ? '<span class="req">required</span>' : ""}</td><td>${md(p.description ?? "")}${extra}</td></tr>`;
    }
    html += `</tbody></table>`;
  }

  const body = op.requestBody?.content ?? {};
  for (const [contentType, media] of Object.entries(body)) {
    const s = resolve(media.schema);
    html += `<h4>Request body <span class="ctype">${esc(contentType)}</span></h4>`;
    if (s.properties) {
      html += `<table class="fields"><thead><tr><th>Part</th><th>Type</th><th></th><th>Meaning</th></tr></thead><tbody>`;
      const req = s.required ?? [];
      for (const [name, raw] of Object.entries(s.properties)) {
        const part = resolve(raw);
        const type = part.type === "array" ? `array (${part.minItems ?? 0}–${part.maxItems ?? "many"}) of files` : part.format === "binary" ? "file" : (part.type ?? "");
        html += `<tr><td class="field"><code>${esc(name)}</code></td><td>${esc(type)}</td><td>${req.includes(name) ? '<span class="req">required</span>' : ""}</td><td>${md(part.description ?? "")}</td></tr>`;
      }
      html += `</tbody></table>`;
      if (media.encoding) {
        html += `<p class="note">Content types: ${Object.entries(media.encoding)
          .map(([part, enc]) => `<code>${esc(part)}</code> → ${esc(enc.contentType)}`)
          .join("; ")}</p>`;
      }
    } else {
      html += schemaTable(s);
    }
  }

  html += `<h4>Answers</h4>`;
  for (const [status, response] of Object.entries(op.responses ?? {})) {
    html += `<div class="response"><h5><code>${esc(status)}</code> ${esc(response.description?.split("\n")[0] ?? "")}</h5>`;
    const rest = response.description?.split("\n").slice(1).join("\n");
    if (rest) html += md(rest);
    for (const [contentType, media] of Object.entries(response.content ?? {})) {
      if (media.schema) html += schemaTable(media.schema);
      if (media.example) html += `<pre>${esc(JSON.stringify(media.example, null, 2))}</pre>`;
      if (!media.schema && !media.example) html += `<p class="note">${esc(contentType)}</p>`;
    }
    html += `</div>`;
  }
  return html + `</section>`;
}

const tagDescriptions = {
  intake: "The design side sends finished design packages here.",
  plotter: "The bridge program on the plotter computer uses these to pick up cut jobs and report the result.",
};

let main = "";
for (const [url, item] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(item)) {
    main += operationHtml(method, url, op);
  }
}

let schemas = "";
for (const [name, schema] of Object.entries(spec.components?.schemas ?? {})) {
  if (name === "Error") continue;
  schemas += `<section class="schema" id="schema-${esc(name)}"><h3>${esc(name)}</h3>${md(schema.description ?? "")}${schemaTable(schema)}</section>`;
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(spec.info.title)}</title>
<link rel="stylesheet" href="/api-docs.css">
</head>
<body>
<header>
  <h1>${esc(spec.info.title)}</h1>
  <p class="version">Version ${esc(spec.info.version)}</p>
  ${md(spec.info.description)}
  <table class="fields">
    <tbody>
      <tr><td class="field"><code>X-API-Key</code></td><td>header</td><td><span class="req">required</span></td><td>The API key. A key works only for its own purpose: uploads or plotter, not both.</td></tr>
      ${(spec.servers ?? []).map((s) => `<tr><td class="field"><code>${esc(s.url)}</code></td><td>server</td><td></td><td>${esc(s.description ?? "")}</td></tr>`).join("")}
      <tr><td class="field"><code>/openapi.yaml</code></td><td>file</td><td></td><td>This specification, for Postman or a code generator.</td></tr>
    </tbody>
  </table>
</header>
<nav>
  ${Object.entries(spec.paths)
    .flatMap(([url, item]) => Object.entries(item).map(([method, op]) => `<a href="#${`${method}-${url}`.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}"><span class="method ${method}">${method.toUpperCase()}</span><code>${esc(url)}</code></a>`))
    .join("\n  ")}
</nav>
<main>
${Object.entries(tagDescriptions)
  .filter(([tag]) => Object.values(spec.paths).some((item) => Object.values(item).some((op) => (op.tags ?? []).includes(tag))))
  .map(([tag, text]) => `<h2>${esc(tag)}</h2><p>${esc(text)}</p>`)
  .join("\n")}
${main}
<h2>Data shapes</h2>
${schemas}
</main>
</body>
</html>
`;

const css = `:root { color-scheme: light dark; }
* { box-sizing: border-box; }
body { margin: 0; padding: 0 20px 80px; font: 15px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; color: #0f172a; background: #fff; }
header, nav, main { max-width: 1040px; margin: 0 auto; }
header { padding: 36px 0 8px; border-bottom: 1px solid #e2e8f0; }
h1 { font-size: 26px; margin: 0; letter-spacing: -0.02em; }
h2 { margin: 48px 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.16em; color: #64748b; }
h3 { margin: 28px 0 6px; font-size: 18px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
h4 { margin: 22px 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.12em; color: #64748b; }
h5 { margin: 14px 0 4px; font-size: 15px; }
p { margin: 8px 0; }
.version { color: #64748b; font-size: 13px; margin: 2px 0 14px; }
code { font: 13px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: #f1f5f9; padding: 1px 5px; border-radius: 4px; }
pre { background: #0f172a; color: #e2e8f0; padding: 14px 16px; border-radius: 10px; overflow: auto; font-size: 13px; }
pre code { background: none; color: inherit; padding: 0; }
nav { display: flex; flex-direction: column; gap: 6px; padding: 18px 0; border-bottom: 1px solid #e2e8f0; }
nav a { display: flex; align-items: center; gap: 10px; text-decoration: none; color: inherit; }
nav a:hover code { background: #e2e8f0; }
.method { display: inline-block; min-width: 58px; text-align: center; padding: 3px 8px; border-radius: 6px; font: 700 11px/1.4 ui-monospace, monospace; letter-spacing: 0.06em; color: #fff; background: #475569; }
.method.post { background: #0f766e; }
.method.get { background: #1d4ed8; }
.summary { font-weight: 600; margin: 4px 0 10px; }
table { border-collapse: collapse; width: 100%; margin: 8px 0 16px; font-size: 14px; }
th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #64748b; padding: 6px 10px; border-bottom: 1px solid #e2e8f0; }
td { padding: 7px 10px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
td.field { white-space: nowrap; }
.req { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #b45309; }
.rules { color: #475569; }
.note, .ctype { color: #64748b; font-size: 13px; font-weight: 400; text-transform: none; letter-spacing: 0; }
.response { border-left: 3px solid #e2e8f0; padding-left: 14px; margin: 10px 0 18px; }
.op, .schema { padding-top: 4px; }
table td table { margin: 6px 0; }
@media (prefers-color-scheme: dark) {
  body { background: #0b1120; color: #e2e8f0; }
  code { background: #1e293b; }
  th, .version, h2, h4, .note, .ctype, .rules { color: #94a3b8; }
  td, th, header, nav { border-color: #1e293b; }
  .req { color: #fbbf24; }
}
`;

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "api-docs.html"), html);
fs.writeFileSync(path.join(outDir, "api-docs.css"), css);
fs.writeFileSync(path.join(outDir, "openapi.yaml"), fs.readFileSync(path.join(here, "openapi.yaml")));
console.log(`api docs written: ${path.relative(root, path.join(outDir, "api-docs.html"))} (${html.length} bytes)`);
