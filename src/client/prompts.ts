// A local prompt composer: no model requests, quotas, or network dependencies.
export const promptFields = {
  subject: {
    label: "Subject",
    options: [
      ["person", "One adult person"],
      ["pair", "Two adults"],
      ["group", "A group of adults"],
      ["fantasy", "Adult fantasy character"],
      ["animal", "Animal / creature"],
      ["landscape", "Landscape / architecture"],
      ["still-life", "Still life / objects"],
      ["mixed", "Surprise me · any subject"],
    ],
  },
  style: {
    label: "Style",
    options: [
      ["photo", "Editorial photography"],
      ["film", "Cinematic film still"],
      ["oil", "Oil painting"],
      ["watercolor", "Watercolor"],
      ["charcoal", "Charcoal drawing"],
      ["digital", "Digital concept art"],
      ["ink", "Ink illustration"],
      ["sculpture", "Marble sculpture"],
      ["diagram", "Anatomical illustration"],
      ["retro", "Vintage print illustration"],
    ],
  },
  setting: {
    label: "Setting",
    options: [
      ["studio", "Minimal studio"],
      ["atelier", "Artist’s atelier"],
      ["forest", "Misty forest"],
      ["city", "City at night"],
      ["coast", "Rocky coast"],
      ["garden", "Botanical garden"],
      ["desert", "Desert ruins"],
      ["library", "Old library"],
      ["space", "Space observatory"],
      ["home", "Sunlit interior"],
    ],
  },
  framing: {
    label: "Framing",
    options: [
      ["close", "Close detail"],
      ["portrait", "Head and shoulders"],
      ["medium", "Waist up"],
      ["full", "Full subject"],
      ["wide", "Wide environmental view"],
    ],
  },
  lighting: {
    label: "Lighting",
    options: [
      ["window", "Soft window light"],
      ["golden", "Golden hour"],
      ["rim", "Dramatic rim light"],
      ["overcast", "Soft overcast light"],
      ["neon", "Neon reflections"],
      ["candle", "Warm candlelight"],
      ["moon", "Cool moonlight"],
      ["studio", "Balanced studio lighting"],
    ],
  },
  mood: {
    label: "Mood",
    options: [
      ["quiet", "Quiet / reflective"],
      ["joy", "Joyful / candid"],
      ["bold", "Bold / confident"],
      ["mystery", "Mysterious"],
      ["dream", "Dreamlike"],
      ["documentary", "Observational / natural"],
    ],
  },
  presentation: {
    label: "Presentation",
    options: [
      ["woman", "Woman / feminine"],
      ["man", "Man / masculine"],
      ["androgynous", "Androgynous person"],
    ],
  },
  age: {
    label: "Adult age",
    options: [
      ["young", "25–35"],
      ["mid", "36–50"],
      ["mature", "51–65"],
      ["older", "66–85"],
    ],
  },
  build: {
    label: "Body type",
    options: [
      ["slender", "Slender"],
      ["athletic", "Athletic"],
      ["broad", "Broad / sturdy"],
      ["full", "Full / curvy"],
      ["stocky", "Stocky"],
      ["average", "Average build"],
    ],
  },
  skin: {
    label: "Skin tone",
    options: [
      ["fair", "Fair"],
      ["light", "Light"],
      ["olive", "Olive"],
      ["tan", "Tan"],
      ["brown", "Brown"],
      ["deep", "Deep brown"],
    ],
  },
  hair: {
    label: "Hair",
    options: [
      ["curls", "Dark curls"],
      ["braids", "Long braids"],
      ["silver", "Silver hair"],
      ["red", "Copper waves"],
      ["short", "Short black hair"],
      ["blond", "Cropped blond hair"],
      ["bald", "Bald"],
      ["coils", "Natural coils"],
    ],
  },
  pose: {
    label: "Pose",
    options: [
      ["standing", "Standing / relaxed"],
      ["seated", "Seated"],
      ["walking", "Walking"],
      ["gesture", "Reaching gesture"],
      ["profile", "Side profile"],
      ["reclining", "Reclining figure study"],
    ],
  },
  clothing: {
    label: "Wardrobe",
    options: [
      ["linen", "Linen layers"],
      ["tailored", "Tailored suit"],
      ["casual", "Everyday casual"],
      ["robe", "Embroidered robe"],
      ["armor", "Fantasy armor"],
      ["workwear", "Practical workwear"],
      ["dress", "Flowing dress"],
      ["knit", "Textured knitwear"],
    ],
  },
  anatomy: {
    label: "Anatomical emphasis",
    options: [
      ["natural", "Natural proportions"],
      ["gesture", "Gesture / balance"],
      ["hands", "Hands / feet"],
      ["muscles", "Surface musculature"],
      ["skeleton", "Skeletal study"],
    ],
  },
  palette: {
    label: "Color palette",
    options: [
      ["earth", "Earth tones"],
      ["pastel", "Soft pastels"],
      ["mono", "Monochrome"],
      ["jewel", "Jewel tones"],
      ["warm", "Warm amber"],
      ["cool", "Cool blues / lavender"],
    ],
  },
} as const;

export type PromptField = keyof typeof promptFields;
export type PromptOptions = Record<PromptField, string> & {
  coverage: "clothed" | "draped" | "nude";
  details: string;
  avoid: string;
};
export type ComposedPrompt = {
  positive: string;
  negative: string;
  seed: string;
};
export const defaultPromptOptions: PromptOptions = {
  ...Object.fromEntries(
    Object.keys(promptFields).map((key) => [key, "random"]),
  ),
  subject: "person",
  coverage: "clothed",
  anatomy: "natural",
  details: "",
  avoid: "",
} as PromptOptions;

export const promptPresets: { name: string; values: Partial<PromptOptions> }[] =
  [
    {
      name: "Portrait",
      values: { subject: "person", style: "photo", framing: "portrait" },
    },
    {
      name: "Character",
      values: {
        subject: "fantasy",
        style: "digital",
        framing: "full",
        clothing: "robe",
      },
    },
    {
      name: "Figure study",
      values: {
        subject: "person",
        style: "charcoal",
        framing: "full",
        coverage: "nude",
        setting: "atelier",
        pose: "seated",
        palette: "mono",
      },
    },
    {
      name: "Anatomy",
      values: {
        subject: "person",
        style: "diagram",
        framing: "full",
        coverage: "nude",
        anatomy: "muscles",
        setting: "studio",
        pose: "standing",
      },
    },
    { name: "Anything goes", values: { subject: "mixed" } },
  ];

function seededRandom(seed: string) {
  let value = 2166136261;
  for (const char of seed)
    value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return () => {
    value += 0x6d2b79f5;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function isHumanSubject(subject: string) {
  return !["animal", "landscape", "still-life"].includes(subject);
}

export function composePrompt(
  options: PromptOptions,
  seed: string,
): ComposedPrompt {
  const random = seededRandom(seed);
  const pick = <T>(items: readonly T[]) =>
    items[Math.floor(random() * items.length)];
  const choice = (field: PromptField): string => {
    const entries: readonly (readonly [string, string])[] =
      promptFields[field].options;
    return (
      entries.find(([id]) => id === options[field])?.[0] || pick(entries)[0]
    );
  };
  // Weight surprise toward people; coverage is never randomly escalated.
  let subject = options.subject;
  if (
    subject !== "random" &&
    !promptFields.subject.options.some(([id]) => id === subject)
  )
    subject = "person";
  if (subject === "mixed" || subject === "random")
    subject = pick([
      "person",
      "person",
      "person",
      "pair",
      "group",
      "fantasy",
      "animal",
      "landscape",
      "still-life",
    ]);
  const human = isHumanSubject(subject);
  const parts: string[] = [];
  const style = choice("style");
  parts.push(
    {
      photo:
        "Editorial photograph with lifelike texture and carefully observed detail",
      film: "Cinematic film still with subtle film grain and considered production design",
      oil: "Oil painting with visible brushwork and layered pigments",
      watercolor:
        "Watercolor painting with translucent washes and textured paper",
      charcoal:
        "Charcoal drawing on textured paper, expressive line and controlled shading",
      digital:
        "Digital concept art with painterly detail and clear visual storytelling",
      ink: "Ink illustration with confident linework and delicate cross-hatching",
      sculpture:
        "Fine-art marble sculpture with subtle tool marks and dimensional form",
      diagram:
        "Educational anatomical illustration with precise structure and clear contours",
      retro:
        "Vintage print illustration with tactile halftone and limited inks",
    }[style]!,
  );
  if (human) {
    const person = {
      woman: "woman",
      man: "man",
      androgynous: "androgynous person",
    }[choice("presentation")];
    const age = {
      young: "25–35",
      mid: "36–50",
      mature: "51–65",
      older: "66–85",
    }[choice("age")];
    parts.push(
      subject === "pair"
        ? `Two clearly adult people, both ages ${age}, one an adult ${person}`
        : subject === "group"
          ? `A small group of clearly adult people, all ages ${age}, including an adult ${person}`
          : `One clearly adult ${person}, age ${age}${subject === "fantasy" ? ", an otherworldly traveler with subtle elven features" : ""}`,
    );
    // Resolve once per field so a random selection cannot change during lookup.
    const describe = (field: PromptField) => {
      const id = choice(field);
      return promptFields[field].options
        .find(([value]) => value === id)![1]
        .toLowerCase();
    };
    parts.push(
      `${describe("build")} body type, ${describe("skin")} skin, ${describe("hair")}`,
    );
    parts.push(
      {
        standing: "Relaxed standing pose with natural weight distribution",
        seated: "Seated comfortably, balanced posture and relaxed hands",
        walking: "Walking mid-stride with believable balance and movement",
        gesture: "One arm reaching upward, readable gesture and natural joints",
        profile: "Side profile, clear silhouette and relaxed posture",
        reclining:
          "Reclining in a calm life-drawing pose, supported limbs and natural weight",
      }[choice("pose")]!,
    );
    if (options.coverage === "nude")
      parts.push(
        "Nonsexual adult nude figure study, respectful fine-art or educational presentation, visible natural anatomy",
      );
    else if (options.coverage === "draped")
      parts.push(
        "Partially draped adult figure study, loosely arranged opaque fabric, nonsexual fine-art presentation",
      );
    else parts.push(`Fully clothed in ${describe("clothing")}`);
    parts.push(
      {
        natural:
          "Believable human anatomy, natural asymmetry and proportionate limbs",
        gesture:
          "Emphasize the line of action, center of gravity and anatomical balance",
        hands:
          "Study the structure of hands and feet, distinct fingers and toes with natural joints",
        muscles:
          "Emphasize surface musculature and bony landmarks with accurate anatomical proportions",
        skeleton:
          "Include a clean, non-graphic skeletal reference alongside the adult figure, clearly defined joints and bone alignment",
      }[choice("anatomy")]!,
    );
  } else {
    parts.push(
      pick(
        {
          animal: [
            "A red fox with alert ears and a flowing tail",
            "A raven with layered iridescent feathers",
            "A fantastical antlered forest creature",
            "An octopus with intricate skin texture",
          ],
          landscape: [
            "An ancient stone bridge and a distant village",
            "A monumental glass conservatory",
            "A winding path through a dramatic mountain valley",
            "A cluster of weathered towers and hanging gardens",
          ],
          "still-life": [
            "A ceramic vase, citrus fruit and folded linen",
            "A collection of mechanical instruments and botanical specimens",
            "A weathered journal, compass and polished stones",
            "Handcrafted glass vessels and sculptural branches",
          ],
        }[subject as "animal" | "landscape" | "still-life"],
      ),
    );
  }
  parts.push(
    {
      studio: "In a minimal studio with a clean, uncluttered backdrop",
      atelier:
        "In an artist’s atelier with worn plaster walls and drawing materials",
      forest: "Within a misty forest of towering trees and ferns",
      city: "On a rain-washed city street with distant night reflections",
      coast: "Beside a rocky coastline and an open horizon",
      garden: "Among lush botanical plants in a quiet garden",
      desert: "Among wind-worn sandstone ruins in the desert",
      library: "Inside an old library with tall shelves and carved wood",
      space: "Inside a space observatory overlooking a distant planet",
      home: "In a sunlit interior with handmade objects and soft textures",
    }[choice("setting")]!,
  );
  const framing = choice("framing");
  parts.push(
    {
      close: human
        ? "Close detail composition focusing on the face or hands"
        : "Close detail composition emphasizing surface texture",
      portrait: human
        ? "Head-and-shoulders portrait, eyes in focus, quiet background"
        : "Tightly framed subject with a quiet background",
      medium: human
        ? "Waist-up composition with natural breathing room"
        : "Medium composition showing the main subject and immediate surroundings",
      full: "Show the full subject with a clear silhouette and room around the edges",
      wide: "Wide environmental composition, subject and setting in visual balance",
    }[framing]!,
  );
  for (const field of ["lighting", "mood", "palette"] as const) {
    const id = choice(field);
    parts.push(promptFields[field].options.find(([value]) => value === id)![1]);
  }
  const details = options.details.trim().slice(0, 600);
  if (details) parts.push(`Specific details: ${details}`);
  const negative = [
    "blur, watermark, unwanted text, compression artifacts",
    ...(human
      ? [
          "unintended extra limbs, fused fingers, distorted joints, distorted anatomy",
        ]
      : []),
    options.avoid.trim().slice(0, 400),
  ]
    .filter(Boolean)
    .join(", ");
  return { positive: parts.join(". ") + ".", negative, seed };
}

// Validate persisted controls so old or malformed local data cannot break the tool.
export function restorePromptOptions(value: unknown): PromptOptions {
  const result = { ...defaultPromptOptions };
  if (!value || typeof value !== "object") return result;
  const saved = value as Record<string, unknown>;
  for (const field of Object.keys(promptFields) as PromptField[]) {
    const candidate = saved[field];
    if (
      candidate === "random" ||
      promptFields[field].options.some(([id]) => id === candidate)
    )
      result[field] = candidate as string;
  }
  if (["clothed", "draped", "nude"].includes(saved.coverage as string))
    result.coverage = saved.coverage as PromptOptions["coverage"];
  if (typeof saved.details === "string")
    result.details = saved.details.slice(0, 600);
  if (typeof saved.avoid === "string") result.avoid = saved.avoid.slice(0, 400);
  return result;
}
