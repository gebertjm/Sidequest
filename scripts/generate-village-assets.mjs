// Original procedural artwork. Source geometry is the editable master; Chromium
// rasterizes it once at authoring time, never during play. No external art/fonts.
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { chromium } from "playwright";

const output = "src/client/village/view/assets";
const source = "docs/tiny-village/art/source";
await mkdir(output, { recursive: true });
await mkdir(source, { recursive: true });
const names = [
  "cottage",
  "storehouse",
  "workshop",
  "garden",
  "mill",
  "bakery",
  "landing",
  "lantern-square",
];
const states = ["damaged", "repaired", "flourishing"];
const frames = {};
const path = (d, fill, extra = "") =>
  `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, color, width = 2, extra = "") =>
  path(
    d,
    "none",
    `stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${extra}`,
  );
const ellipse = (x, y, rx, ry, fill, extra = "") =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
function plant(x, y, color = "#738765") {
  return `<g transform="translate(${x} ${y})">${line("M0 1Q-9-14-5-21M0 0Q10-12 7-24", color, 3)}${ellipse(-7, -12, 7, 3, color)}${ellipse(8, -17, 7, 3, color)}</g>`;
}
function house(kind, state) {
  const worn = state === "damaged",
    lush = state === "flourishing";
  const roof = worn
    ? "#788173"
    : ["#aa6750", "#836b57", "#a4724f", "#929b68", "#82664e", "#b57655"][
        kind % 6
      ];
  let art = ellipse(130, 210, 105, 27, "#193b3a", 'opacity=".22"');
  if (kind === 3) {
    art += path("M23 171 124 121 233 173 131 225Z", "#76624c");
    for (let row = 0; row < 4; row++) {
      const y = 153 + row * 13;
      art += line(
        `M${54 + row * 4} ${y}l91 44`,
        worn ? "#8d8062" : "#b6ab77",
        7,
      );
      if (!worn)
        for (let col = 0; col < 5; col++)
          art += plant(
            63 + col * 19 + row * 4,
            y + col * 9,
            lush ? "#8aa36c" : "#718558",
          );
    }
    art += line(
      "M30 163v-29m0 9 83-42m0-8v22m9 99v-30m0 4 107-53m0-8v27",
      "#a18c66",
      5,
    );
  } else if (kind === 6) {
    art += path(
      "M32 137 126 90 229 144 133 195Z",
      worn ? "#827b66" : "#a0835e",
    );
    for (let i = 0; i < 9; i++)
      art += line(`M${39 + i * 11} ${139 - i * 5.4}l94 49`, "#685744", 2);
    art += line("M41 143v54m90-8v42m85-87v53", "#76614b", 9);
    art += path("M158 158q35 9 67-18l-5 17q-38 25-62 1", "#506e6b");
    art += line("M45 123v-40m0 12 47 22", "#897356", 5);
    if (!worn) art += path("M88 113h13v19H88Z", "#edc07b");
  } else if (kind === 7) {
    art += path(
      "M30 163 122 118 224 167 130 215Z",
      worn ? "#999b80" : "#c9bd97",
    );
    for (let i = 0; i < 4; i++)
      art += line(`M${53 + i * 22} ${155 - i * 10}l88 44`, "#aca585", 1.5);
    art += line("M126 172V65m-23 104 47-23", "#79634c", 7);
    art += path(
      "M110 71 126 59 144 70 144 104 126 115 110 104Z",
      worn ? "#75816c" : "#f1c878",
    );
    art += path("M105 70 126 49 149 70Z", "#63755f");
    art += path("M47 179 72 167 109 184 84 198Z", "#8a6e50");
    art += line("M51 185v13m49-10v13", "#6c5946", 5);
  } else {
    const tall = kind === 4 ? -13 : 0;
    art += `<g transform="translate(0 ${tall})">`;
    art += path(
      "M48 119 130 161 130 221 48 179Z",
      worn ? "#b1ad8c" : "#e2cfa5",
    );
    art += path(
      "M130 161 210 119 210 181 130 221Z",
      worn ? "#87917b" : "#baa57e",
    );
    art += path("M31 118 103 40 193 83 128 169Z", roof);
    art += path(
      "M128 169 193 83 228 120 209 130Z",
      worn ? "#596c61" : "#7e5845",
    );
    art += line("M31 118 128 169 228 120", "#776049", 4);
    for (let i = 0; i < 5; i++)
      art += line(
        `M${49 + i * 12} ${103 - i * 13}l78 39`,
        "#563f37",
        1.8,
        'opacity=".22"',
      );
    for (let i = 0; i < 17; i++) {
      const x = 49 + ((i * 37) % 103),
        y = 113 - ((i * 17) % 53);
      art += line(
        `M${x} ${y}l9 4`,
        worn ? "#a7aa86" : "#d69b6b",
        2,
        'opacity=".48"',
      );
    }
    art += path("M72 157 99 171 99 205 72 191Z", "#79634c");
    art += line("M85 164v32", "#4d5546", 2);
    art += path(
      "M153 163 185 147 185 172 153 188Z",
      worn ? "#4d655e" : "#edc47e",
    );
    art += line("M169 155v23m-15-4 30-15", "#856b4f", 3);
    art += line("M49 124v53m81-9v51m78-89v49", "#987856", 4);
    if (kind === 0 || kind === 5)
      art +=
        path("M75 70V27l17-9 18 10v44l-17 10Z", "#b29773") +
        path("M75 27 92 18l18 10-18 9Z", "#d1bb93");
    if (kind === 1)
      art +=
        path("M153 202v-24l26-13 19 10v22l-24 14Z", "#9e805b") +
        line("M155 180 176 191l21-12m-21 12v17", "#d0ad79", 2);
    if (kind === 2)
      art +=
        path("M34 189 61 175 113 200 86 214Z", "#ad8b5d") +
        line("M43 196v15m55-3v13", "#6a5d45", 5) +
        line("M47 183l46 22", "#ddd1a6", 4);
    if (kind === 4) {
      art += `<g transform="translate(206 187)">${ellipse(0, 0, 26, 38, "#6a5945")}${ellipse(0, 0, 17, 28, "#c3aa78")}${ellipse(0, 0, 10, 18, "#6b6049")}`;
      for (let angle = 0; angle < 360; angle += 45)
        art += `<path d="M0 0 0-35" stroke="#ac9063" stroke-width="6" transform="rotate(${angle})"/>`;
      art += "</g>";
    }
    if (kind === 5)
      art +=
        path("M144 205v-18q18-39 38-18v24Z", "#d0aa7b") +
        path("M150 199v-14q13-25 25-12v18Z", worn ? "#5b6557" : "#bc7748");
    if (worn)
      art +=
        path("M74 91 102 61 128 75 101 109Z", "#354f4b") +
        line("M73 163l27 30m-27-16 27 30", "#a28b63", 5);
    else
      art += path(
        "M72 88 96 63 121 77 99 103Z",
        "#c79464",
        'stroke="#d9b187" stroke-width="2"',
      );
    art += "</g>";
  }
  if (worn) art += plant(45, 202, "#73876c") + plant(193, 206, "#7b8d71");
  if (lush) {
    art += plant(49, 188, "#88a06b") + plant(190, 193, "#8ba570");
    for (let i = 0; i < 5; i++)
      art += ellipse(
        45 + i * 5,
        172 + (i % 2) * 3,
        3.5,
        3.5,
        i % 2 ? "#e0bd7b" : "#b9b6ce",
      );
    art += path("M152 205 186 188 186 200 152 217Z", "#97734f");
    for (let i = 0; i < 4; i++)
      art += plant(157 + i * 7, 199 - i * 3, "#95ab73");
    if (kind !== 7)
      art +=
        line("M24 197V138m0 3 15-8", "#8f7859", 3) +
        path("M33 133h13v19H33Z", "#edc47e");
  }
  return `<g filter="url(#paint)">${art}</g>`;
}
const definitions = `<defs><filter id="paint" x="-.03" y="-.03" width="1.06" height="1.06" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="3" seed="19" result="grain"/><feComposite in="grain" in2="SourceAlpha" operator="in" result="clipped"/><feComponentTransfer in="clipped" result="faded"><feFuncA type="linear" slope=".12"/></feComponentTransfer><feBlend in="SourceGraphic" in2="faded" mode="soft-light"/></filter><radialGradient id="glow"><stop stop-color="#efbd6d" stop-opacity=".55"/><stop offset="1" stop-color="#efbd6d" stop-opacity="0"/></radialGradient></defs>`;
const svg = (width, height, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${definitions}${body}</svg>`;
let buildings = "";
for (let s = 0; s < 3; s++)
  for (let k = 0; k < 8; k++) {
    buildings += `<g transform="translate(${k * 256} ${s * 256})">${house(k, states[s])}</g>`;
    frames[`${names[k]}.${states[s]}`] = {
      atlas: "buildings",
      rect: [k * 256, s * 256, 256, 256],
      pivot: [128, 212],
    };
  }
let terrain = "";
for (let k = 0; k < 8; k++) {
  let art = "";
  if (k < 3) {
    art += path(
      "M0 160 128 96 256 160 128 224Z",
      ["#7e906e", "#c8ba95", "#5c8385"][k],
    );
    for (let i = 0; i < 50; i++)
      art += line(
        `M${30 + ((i * 37) % 185)} ${146 + ((i * 13) % 34)}l${4 + (i % 11)} ${k === 2 ? 0 : 2}`,
        ["#9baa7b", "#dfd1aa", "#a9c4b2"][k],
        1.2,
        'opacity=".45"',
      );
    if (k === 0) art += plant(99, 174, "#82966d") + plant(158, 158, "#83976d");
  } else if (k === 3) {
    art +=
      ellipse(128, 205, 44, 14, "#264840", 'opacity=".2"') +
      line("M125 206V94", "#817358", 13);
    for (let i = 0; i < 8; i++)
      art += ellipse(
        128 + ((i % 3) - 1) * 23,
        60 + i * 14,
        40 - i,
        21,
        "#" + ["6f8967", "82976f", "708765"][i % 3],
      );
  } else if (k === 4)
    art +=
      ellipse(128, 208, 35, 10, "#53694e") +
      plant(117, 205) +
      plant(141, 197, "#9aab7a");
  else if (k === 5)
    art += `<circle cx="128" cy="160" r="105" fill="url(#glow)"/>`;
  else if (k === 6)
    art +=
      path("M39 169q86 52 174-6l-21 31q-71 46-140-4Z", "#897858") +
      line("M49 175q83 42 152-6", "#c4af7f", 4);
  else
    for (let i = 0; i < 8; i++)
      art +=
        plant(85 + i * 13, 183 + (i % 2) * 8, "#9caf7a") +
        ellipse(
          82 + i * 13,
          163 + (i % 2) * 8,
          3,
          4,
          ["#e8c37e", "#c4bad0"][i % 2],
        );
  terrain += `<g transform="translate(${k * 256} 0)" filter="url(#paint)">${art}</g>`;
  frames[
    ["grass", "path", "water", "tree", "shrub", "glow", "boat", "flowers"][k]
  ] = {
    atlas: "terrain",
    rect: [k * 256, 0, 256, 256],
    pivot: [128, k < 3 ? 160 : 212],
  };
}
let characters = "";
for (let person = 0; person < 4; person++)
  for (let f = 0; f < 8; f++) {
    const x = f * 64,
      y = person * 64,
      skin = ["#b97d58", "#d3ab7d", "#925f45", "#c78f62"][person],
      coat = ["#a58159", "#526f75", "#b8805e", "#7f9565"][person];
    const step = Math.sin((f / 8) * Math.PI * 2) * 4;
    characters += `<g transform="translate(${x} ${y})">${ellipse(32, 56, 12, 4, "#24463d", 'opacity=".25"')}${line(`M28 42l${-step} 14m11-14 ${step} 14`, "#645947", 5)}${path("M22 28q10-6 20 0l4 20-25 1Z", coat)}${ellipse(32, 18, 8, 10, skin)}${path("M24 14q8-15 17 0l-4-1q-8-6-13 1Z", "#5c5545")}${line(`M23 31l-6 ${9 + step}m25-9 6 ${8 - step}`, coat, 5)}${person === 0 ? path("M27 31h11v16H27Z", "#d0bb8b") : ""}${person === 2 ? path("M21 31l23 14-2 6-23-14Z", "#d7bc82") : ""}</g>`;
    frames[`resident.${person}.${f}`] = {
      atlas: "characters",
      rect: [x, y, 64, 64],
      pivot: [32, 56],
    };
  }
const sources = {
  buildings: svg(2048, 768, buildings),
  terrain: svg(2048, 256, terrain),
  characters: svg(512, 256, characters),
};
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
    : {}),
});
try {
  for (const [name, body] of Object.entries(sources)) {
    const width = name === "characters" ? 512 : 2048,
      height = name === "buildings" ? 768 : 256;
    await writeFile(`${source}/${name}.svg`, body);
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
    });
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}</style>${body}`,
    );
    await page.screenshot({
      path: `${output}/${name}.png`,
      omitBackground: true,
    });
    await page.close();
  }
  await writeFile(
    `${output}/atlas.json`,
    JSON.stringify(
      {
        version: 1,
        authoring: "Original procedural SVG; no third-party art",
        rasterizer: browser.version(),
        sources: Object.fromEntries(
          Object.entries(sources).map(([key, value]) => [
            key,
            createHash("sha256").update(value).digest("hex"),
          ]),
        ),
        atlases: {
          buildings: [2048, 768],
          terrain: [2048, 256],
          characters: [512, 256],
        },
        frames,
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  await browser.close();
}
console.log(
  "Generated original terrain, 24 building states and 32 character frames.",
);
