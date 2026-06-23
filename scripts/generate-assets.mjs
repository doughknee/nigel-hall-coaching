/**
 * generate-assets.mjs
 * -------------------
 * Generates the branded static assets from the NH mark + brand fonts:
 *   - /public/favicon.svg          scalable mark on a granite tile
 *   - /public/favicon-32.png       32px raster fallback
 *   - /public/apple-touch-icon.png 180px iOS icon
 *   - /public/og-image.jpg         1200x630 share card (mark + tagline on granite)
 *   - /public/site.webmanifest     PWA manifest
 *
 * Pipeline: satori (layout + text→paths, using Space Grotesk) → resvg (raster)
 * → sharp (jpg). Fonts come from the installed @fontsource package; they're
 * woff2, so we decompress to TTF (satori needs sfnt) with wawoff2.
 *
 * These outputs are committed, so this only needs to run when the brand mark,
 * tagline or wordmark changes:  npm run assets
 *
 * NOTE: brand strings/colors below mirror src/config/site.ts. If you change the
 * tagline or wordmark there, re-run this script to refresh the share card.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import wawoff2pkg from "wawoff2";

const { decompress } = wawoff2pkg;

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const pub = join(root, "public");
const fontsDir = join(root, "node_modules", "@fontsource", "space-grotesk", "files");

// --- brand constants (mirror src/config/site.ts) -----------------------------
const COLOR = {
  granite: "#1B1A18",
  chalk: "#F4F1E9",
  stone: "#9B958A",
  send: "#E35433",
};
const WORDMARK = "NIGEL HALL";
const SUB = "BOULDERING COACH";
const TAGLINE = "Send harder.";
const STRAPLINE = "Bouldering coaching & remote video review";

// --- NH mark (explicit colors, since SVG currentColor can't flip in a raster) -
const markSvg = (barFill) => `<svg viewBox="0 0 110 104" xmlns="http://www.w3.org/2000/svg">
  <rect x="7" y="8" width="15" height="88" fill="${barFill}"/>
  <polygon points="7,8 22,8 52,96 37,96" fill="${barFill}"/>
  <rect x="37" y="8" width="15" height="88" fill="${barFill}"/>
  <rect x="52" y="45" width="36" height="15" fill="${COLOR.send}"/>
  <rect x="88" y="8" width="15" height="88" fill="${barFill}"/>
</svg>`;

const faviconSvg = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" width="100" height="100">
  <rect width="100" height="100" rx="22" fill="${COLOR.granite}"/>
  <g transform="translate(18.5,20) scale(0.575)">
    <rect x="7" y="8" width="15" height="88" fill="${COLOR.chalk}"/>
    <polygon points="7,8 22,8 52,96 37,96" fill="${COLOR.chalk}"/>
    <rect x="37" y="8" width="15" height="88" fill="${COLOR.chalk}"/>
    <rect x="52" y="45" width="36" height="15" fill="${COLOR.send}"/>
    <rect x="88" y="8" width="15" height="88" fill="${COLOR.chalk}"/>
  </g>
</svg>`;

// --- helpers -----------------------------------------------------------------
async function loadTtf(weight) {
  const woff2 = await readFile(join(fontsDir, `space-grotesk-latin-${weight}-normal.woff2`));
  return Buffer.from(await decompress(woff2));
}

/** tiny hyperscript for satori's element tree */
function h(type, style, children) {
  return { type, props: { style, children } };
}

function renderPng(svg, width) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { loadSystemFonts: false },
  });
  return resvg.render().asPng();
}

// --- build -------------------------------------------------------------------
async function main() {
  await mkdir(pub, { recursive: true });

  const [sg700, sg500] = await Promise.all([loadTtf(700), loadTtf(500)]);
  const fonts = [
    { name: "Space Grotesk", data: sg700, weight: 700, style: "normal" },
    { name: "Space Grotesk", data: sg500, weight: 500, style: "normal" },
  ];

  const markDataUri =
    "data:image/svg+xml;base64," + Buffer.from(markSvg(COLOR.chalk)).toString("base64");

  // ---- OG share card (1200x630) ----
  const tree = h(
    "div",
    {
      width: 1200,
      height: 630,
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: 72,
      backgroundColor: COLOR.granite,
      color: COLOR.chalk,
      fontFamily: "Space Grotesk",
      backgroundImage:
        "radial-gradient(900px 520px at 88% -8%, rgba(227,84,51,0.22), rgba(27,26,24,0) 62%)",
    },
    [
      // header: mark + wordmark
      h("div", { display: "flex", alignItems: "center" }, [
        { type: "img", props: { src: markDataUri, width: 92, height: 87 } },
        h("div", { display: "flex", flexDirection: "column", marginLeft: 28 }, [
          h("div", { fontSize: 44, fontWeight: 700, letterSpacing: -1 }, WORDMARK),
          h(
            "div",
            { fontSize: 18, fontWeight: 500, letterSpacing: 8, color: COLOR.stone, marginTop: 8 },
            SUB,
          ),
        ]),
      ]),
      // footer: accent bar + tagline + strapline
      h("div", { display: "flex", flexDirection: "column" }, [
        h("div", { width: 132, height: 10, backgroundColor: COLOR.send, borderRadius: 6, marginBottom: 30 }, ""),
        h("div", { fontSize: 100, fontWeight: 700, lineHeight: 1, letterSpacing: -3 }, TAGLINE),
        h("div", { fontSize: 30, fontWeight: 500, color: COLOR.stone, marginTop: 22 }, STRAPLINE),
      ]),
    ],
  );

  const ogSvg = await satori(tree, { width: 1200, height: 630, fonts });
  const ogPng = renderPng(ogSvg, 1200);
  await sharp(ogPng).jpeg({ quality: 86, mozjpeg: true }).toFile(join(pub, "og-image.jpg"));
  console.log("✓ og-image.jpg");

  // ---- favicons ----
  await writeFile(join(pub, "favicon.svg"), faviconSvg, "utf8");
  await writeFile(join(pub, "favicon-32.png"), renderPng(faviconSvg, 32));
  await writeFile(join(pub, "apple-touch-icon.png"), renderPng(faviconSvg, 180));
  console.log("✓ favicon.svg, favicon-32.png, apple-touch-icon.png");

  // ---- web manifest ----
  const manifest = {
    name: "Nigel Hall, Bouldering Coach",
    short_name: "Nigel Hall",
    theme_color: COLOR.granite,
    background_color: COLOR.granite,
    display: "standalone",
    icons: [
      { src: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/favicon.svg", type: "image/svg+xml", purpose: "any" },
    ],
  };
  await writeFile(join(pub, "site.webmanifest"), JSON.stringify(manifest, null, 2));
  console.log("✓ site.webmanifest");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
