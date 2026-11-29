import { readFile, writeFile, mkdir } from "node:fs/promises";

// Import only the latest province-capital mayoral ballot, never council totals.
const base = "https://secim.haberturk.com";
const root = new URL("../", import.meta.url);
const cities = JSON.parse(await readFile(new URL("Content/Assets/Maps/cities.json", root), "utf8"));
const firstPath = "/secim/secim2024/yerel-secim/sehir/adiyaman-2";
const download = async (path) => {
  const response = await fetch(`${base}${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.text();
};
const first = await download(firstPath);
const paths = [...new Set([...first.matchAll(/href="(\/secim\/secim2024\/yerel-secim\/sehir\/[^"/]+)"/g)].map((match) => match[1]))];
if (paths.length !== 81) throw new Error("Expected 81 province sources.");
const normalize = (name) => name.replaceAll("ı", "i").normalize("NFD").replace(/[\u0300-\u036f\s]/g, "").toLowerCase();
const decode = (text) => text.replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replaceAll("&amp;", "&").replaceAll("&quot;", '"');
const text = (html) => decode(html.replace(/<[^>]+>/g, "").trim());
const aliases = { "ak-parti": "AKP", chp: "CHP", mhp: "MHP", "iyi-parti": "IYI", "dem-parti": "DEM", "yeniden-refah": "YRP", "zafer-partisi": "ZAFER", "tip": "TIP", "turkiye-isci-partisi": "TIP", "bbp": "BBP", "bagimsiz": "INDEPENDENT" };
const parties = {};
const provinces = [];
for (let offset = 0; offset < paths.length; offset += 4) {
  const results = await Promise.all(paths.slice(offset, offset + 4).map(async (path) => {
    const html = path === firstPath ? first : await download(path);
    const slug = path.split("/").at(-1).replace(/-\d+$/, "");
    const city = cities.find((city) => normalize(city.name) === ({ afyonkarahisar: "afyon" }[slug] ?? slug));
    if (!city) throw new Error(`Unknown province ${slug}`);
    const table = [...html.matchAll(/<table\b[^>]*class="gray red tables"[^>]*>([\s\S]*?)<\/table>/g)][0]?.[1];
    if (!table) throw new Error(`Missing mayor table: ${slug}`);
    const votes = {};
    for (const match of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
      const cells = [...match[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
      if (cells.length !== 6 || !cells[0].includes("/aday/")) continue;
      const party = /\/parti\/([^"/]+)-\d+"[^>]*title="([^"]+)"[^>]*>[\s\S]*?<\/a>/.exec(cells[1]);
      const partySlug = party?.[1] ?? "bagimsiz";
      const id = ({ bgmsz: "INDEPENDENT", zp: "ZAFER" })[partySlug] ?? aliases[partySlug] ?? partySlug.toUpperCase().replaceAll("-", "_");
      const count = Number(text(cells[2]).replaceAll(".", ""));
      if (!Number.isSafeInteger(count) || count < 0) throw new Error(`Invalid votes: ${slug}`);
      parties[id] = { name: party ? decode(party[2]) : "Independent", abbreviation: party ? text(cells[1]) : "Independent" };
      votes[id] = (votes[id] ?? 0) + count;
    }
    if (Object.keys(votes).length < 2) throw new Error(`Incomplete result: ${slug}`);
    return { provinceId: city.id, scope: html.includes("BÜYÜKŞEHİR BELEDİYE BAŞKAN ADAYLARI") ? "metropolitan-mayor" : "province-capital-mayor", sourceUrl: `${base}${path}`, votes };
  }));
  provinces.push(...results);
  console.log(`Imported ${provinces.length}/81 provinces`);
}
const database = { schemaVersion: 1, electionId: "local-2024", date: "2024-03-31", retrievedOn: "2026-11-29", parties, provinces: provinces.sort((a, b) => a.provinceId - b.provinceId) };
await mkdir(new URL("Content/Assets/Data/", root), { recursive: true });
await writeFile(new URL("Content/Assets/Data/latest-local-election.json", root), `${JSON.stringify(database, null, 2)}\n`);
