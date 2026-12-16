// Builds src/data/area-facts.json: 2021 Census figures for each area the website covers.
// Run by hand when the figures need refreshing: node scripts/build-area-facts.mjs
// Source: Statistics Canada, Census Profile, 2021 Census of Population (census divisions), Open Government Licence - Canada.
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const { regions } = JSON.parse(readFileSync(new URL("src/data/places.json", root), "utf8"));
// Census division codes. Each area is exactly one census division.
const divisions = {
  "durham-region": "3518", "york-region": "3519", toronto: "3520", "peel-region": "3521",
  "halton-region": "3524", "niagara-region": "3526", "waterloo-region": "3530", "oxford-county": "3532",
};

function csv(text) {
  const [head, ...rows] = text.replace(/^﻿/, "").trim().split(/\r?\n/).map((line) => line.split(","));
  return rows.map((cells) => Object.fromEntries(head.map((name, i) => [name, cells[i]])));
}

const facts = {};
for (const { slug } of regions) {
  const code = divisions[slug];
  if (!code) throw new Error(`No census division for ${slug}`);
  const response = await fetch(
    `https://api.statcan.gc.ca/census-recensement/profile/sdmx/rest/data/STC_CP,DF_CD/A5.2021A0003${code}.1.1+41+42+43+44+45+46+47.1`,
    { headers: { Accept: "application/vnd.sdmx.data+csv", "Accept-Language": "en" }, signal: AbortSignal.timeout(90_000) });
  if (!response.ok) throw new Error(`${response.status} for ${slug}`);
  const rows = csv(await response.text());
  const figure = (id) => Number(rows.find((r) => r.REF_AREA === `2021A0003${code}` && r.CHARACTERISTIC === String(id))?.OBS_VALUE ?? NaN);
  const homeTypes = { detached: figure(42), semi: figure(43), row: figure(44), duplex: figure(45), lowRise: figure(46), highRise: figure(47) };
  facts[slug] = { censusDivision: code, population: figure(1), homes: figure(41), homeTypes };
  if (![facts[slug].population, facts[slug].homes, ...Object.values(homeTypes)].every(Number.isFinite)) throw new Error(`Census gap for ${slug}`);
  // The home types leave out movable dwellings and "other single-attached", so they may fall a little short of the total.
  const sum = Object.values(homeTypes).reduce((a, b) => a + b, 0);
  if (sum > facts[slug].homes || sum < facts[slug].homes * 0.97) throw new Error(`Home types do not match the total for ${slug}: ${sum} of ${facts[slug].homes}`);
}
const checked = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
writeFileSync(new URL("src/data/area-facts.json", root), JSON.stringify({ checked, areas: facts }, null, 1) + "\n");
for (const [slug, f] of Object.entries(facts)) console.log(slug, f.population, f.homes, JSON.stringify(f.homeTypes));
