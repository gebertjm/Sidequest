import type { Landmark } from "./model";

export const landmarks: {
  id: Landmark;
  name: string;
  description: string;
  discoveries: string[];
}[] = [
  {
    id: "cottage",
    name: "The cottage",
    description: "A crooked roof, a sheltered doorstep. Somewhere to begin.",
    discoveries: [
      "An old brass key waits beneath a flowerpot.",
      "Someone has swept the doorstep, despite the weeds.",
      "A folded welcome note rests beside the window.",
    ],
  },
  {
    id: "landing",
    name: "The river landing",
    description: "The water carries fallen leaves past a quiet wooden pier.",
    discoveries: [
      "Fresh rope holds one loose plank in place.",
      "A carved boat is tucked safely above the waterline.",
      "A faint path follows the river toward the headland.",
    ],
  },
  {
    id: "lantern-square",
    name: "The lantern square",
    description: "Empty benches face a lantern that has not been lit in years.",
    discoveries: [
      "Four names are scratched into a sheltered stone.",
      "The lantern glass is cleaner than its weathered frame.",
      "Wildflowers have found their way between the paving stones.",
    ],
  },
];
