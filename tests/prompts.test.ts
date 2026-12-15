import { describe, expect, it } from "vitest";
import {
  composePrompt,
  defaultPromptOptions,
  promptFields,
  restorePromptOptions,
} from "../src/client/prompts";

describe("local image prompt composition", () => {
  it("repeats a seed and keeps explicit choices while varying random fields", () => {
    const options = {
      ...defaultPromptOptions,
      style: "charcoal",
      skin: "deep",
      details: "a green scarf and a silver prosthetic hand",
    };
    const first = composePrompt(options, "forest");
    expect(first).toEqual(composePrompt(options, "forest"));
    const variations = Array.from(
      { length: 30 },
      (_, i) => composePrompt(options, String(i)).positive,
    );
    expect(new Set(variations).size).toBe(30);
    for (const positive of variations) {
      expect(positive).toContain("Charcoal drawing");
      expect(positive).toContain("deep brown skin");
      expect(positive).toContain(options.details);
      expect(positive).toContain("clearly adult");
      expect(positive).toContain("Fully clothed");
      expect(positive).not.toMatch(/nude|draped/i);
    }
  });
  it("offers explicit adult nude / draped anatomy without wardrobe contradictions", () => {
    for (const coverage of ["nude", "draped"] as const) {
      const result = composePrompt(
        {
          ...defaultPromptOptions,
          subject: "pair",
          coverage,
          anatomy: "skeleton",
          clothing: "armor",
        },
        "study",
      );
      expect(result.positive).toContain("Two clearly adult people, both ages");
      expect(result.positive).toContain(
        coverage === "nude"
          ? "Nonsexual adult nude figure study"
          : "Partially draped adult figure study",
      );
      expect(result.positive).toContain("skeletal reference");
      expect(result.positive).not.toMatch(/armor|Fully clothed/);
    }
  });
  it("ignores human controls for nonhuman subjects and separates negatives", () => {
    for (const subject of ["animal", "landscape", "still-life"]) {
      const result = composePrompt(
        {
          ...defaultPromptOptions,
          subject,
          coverage: "nude",
          anatomy: "muscles",
          avoid: "hats, red skies",
        },
        "nature",
      );
      expect(result.positive).not.toMatch(/adult|nude|musculature|skin|hats/);
      expect(result.negative).toContain("hats, red skies");
      expect(result.negative).not.toContain("fused fingers");
    }
  });
  it("stays within studio limits with maximum custom details across every control", () => {
    for (const field of Object.keys(
      promptFields,
    ) as (keyof typeof promptFields)[]) {
      for (const [value] of promptFields[field].options) {
        const result = composePrompt(
          {
            ...defaultPromptOptions,
            [field]: value,
            coverage: "nude",
            details: "x".repeat(600),
            avoid: "y".repeat(400),
          },
          value,
        );
        expect(result.positive.length).toBeLessThanOrEqual(2048);
        expect(result.positive).not.toContain("undefined");
        expect(result.positive).toContain("x".repeat(600));
        expect(result.negative.length).toBeLessThanOrEqual(1024);
      }
    }
  });
  it("recovers usable defaults from invalid or old saved controls", () => {
    expect(restorePromptOptions(null)).toEqual(defaultPromptOptions);
    expect(
      restorePromptOptions({
        subject: "outdated",
        coverage: "invalid",
        age: 14,
        details: 12,
        style: "oil",
        avoid: "z".repeat(999),
      }),
    ).toEqual({
      ...defaultPromptOptions,
      style: "oil",
      avoid: "z".repeat(400),
    });
  });
});
