// Stable authored IDs and text keys. Save files contain IDs, never this prose.
export const RESIDENT_IDS = ["mara", "ivo", "nell", "jun"] as const;
export type ResidentId = (typeof RESIDENT_IDS)[number];
export const EVIDENCE_IDS = [
  "letter",
  "lens",
  "seeds",
  "marked-tool",
  "carved-boat",
] as const;
export type EvidenceId = (typeof EVIDENCE_IDS)[number];
export const CHOICES = { "jun.garden": ["shared", "quiet"] } as const;
export type ChoiceId = keyof typeof CHOICES;
export const CHOICE_OWNERS: Record<ChoiceId, ResidentId> = {
  "jun.garden": "jun",
};
export type Condition =
  | { kind: "building"; id: string }
  | { kind: "introduced"; id: string }
  | { kind: "evidence"; id: string }
  | { kind: "quest"; id: string }
  | { kind: "choice"; id: string; value: string };
export type Quest = {
  id: string;
  resident?: ResidentId;
  required: boolean;
  deferred?: boolean;
  title: string;
  description: string;
  payoff: string;
  requires: string[];
  objectives: { text: string; condition: Condition }[];
  reward: Partial<Record<"wood" | "stone" | "food" | "goods", number>>;
  cost?: Partial<Record<"wood" | "stone" | "food" | "goods", number>>;
};
export const TEXT: Record<string, string> = {
  "mara.role": "Carpenter · keeps the roofs over people's heads",
  "mara.intro":
    "Mara braces a crooked door with her boot. ‘Elian offered you the cottage? Then we'll start with its roof. A tower can wait. Rain has never respected a council meeting.’ She hands you the sound end of a beam.",
  "mara.answer": "Let's make the homes safe first.",
  "ivo.role": "Former ferryman · knows the river's safe crossings",
  "ivo.intro":
    "Ivo tests a knot twice before looking up. ‘The Mere remembers where the shallows are. I used to remember too.’ He glances toward the broken landing. ‘Repair the planks and I'll show you where to step. No one leaves on an unsafe boat.’",
  "ivo.answer": "We'll repair the landing together.",
  "nell.role": "Adult apprentice · records the keeper's small observations",
  "nell.intro":
    "Nell has covered a notebook with tiny drawings of windows. ‘Everyone asks when the lighthouse will work. I'd like to know why Elian's letter took so long.’ She leaves a space on the page. ‘May I record what you find? A warm window counts as evidence of something.’",
  "nell.answer": "Keep a page for what we learn.",
  "jun.role": "Gardener · wants useful work to belong to everyone",
  "jun.intro":
    "Jun arrives carrying an empty planting tray. ‘I saw your repaired roof from the towpath. Is there room for someone who knows seeds?’ They study the garden. ‘I'm happy to grow food. I'd like a say in where it goes, too.’",
  "jun.shared": "Plan a shared harvest and meals together.",
  "jun.quiet": "Make a quiet seed exchange that everyone can use.",
  "letter.title": "Read the keeper's delayed letter",
  "letter.text":
    "Under the repaired window you unfold Elian's letter: ‘The cottage is yours if you can make a home of it. Please keep a light in the window. There is work here worth sharing.’ The river-post stamp is older than you expected. It says nothing about where Elian is now.",
  "keepsakes.title": "Search the cottage shelf",
  "keepsakes.text":
    "Behind a loose shelf you find a small lens wrapped in cloth and a dry packet of seeds. Nell might make something of the lens; Jun will know how to wake the seeds. Neither can be sold or accidentally spent.",
  "roof.title": "A light in the window",
  "roof.description":
    "Make the offered cottage a home and read the letter that brought you here.",
  "roof.payoff":
    "A patched roof and Elian's invitation give the village a beginning. Jun can now be welcomed from the resident list.",
  "roof.build": "Restore the cottage with 4 wood and 2 stone.",
  "roof.read": "Read the keeper's letter at the cottage.",
  "tools.title": "A bench worth keeping",
  "tools.description":
    "Mara would rather mend a useful workbench than make promises about a tower.",
  "tools.payoff":
    "Mara tests the repaired bench. ‘Level enough. Let's build something people can use.’",
  "tools.meet": "Introduce yourself to Mara.",
  "tools.build": "Restore the workshop.",
  "roots.title": "Room to put down roots",
  "roots.description":
    "Welcome Jun and give the village somewhere to grow food.",
  "roots.payoff":
    "Jun presses a palm into the soil. The garden's harvest is a shared decision, not a debt anyone owes you.",
  "roots.meet": "Welcome Jun after repairing the cottage.",
  "roots.build": "Restore the garden.",
  "crossing.title": "Safe boards by the river",
  "crossing.description":
    "Bring the workshop and garden together around a safe landing.",
  "crossing.payoff":
    "Ivo checks the new ropes. ‘These will hold.’ The landing is ready for the expedition routes that come in the next phase.",
  "crossing.meet": "Introduce yourself to Ivo.",
  "crossing.build": "Restore the river landing.",
  "mara.task": "The marked tool",
  "mara.need":
    "Mara left a family-marked tool on Quarry Path. Recovering it will give her a reason to tell its story. The route opens with the expedition phase.",
  "mara.find": "Recover the marked tool on Quarry Path (future expedition).",
  "mara.payoff":
    "Mara hangs the tool above her bench and tells you who taught her to use it.",
  "ivo.task": "A small boat ashore",
  "ivo.need":
    "Ivo remembers a carved toy boat near Willow Bank. He would like it brought home. The route opens with the expedition phase.",
  "ivo.find": "Recover the carved boat at Willow Bank (future expedition).",
  "ivo.payoff":
    "Ivo sets the little boat by the landing, facing the shore he used to avoid.",
  "nell.task": "A practice lantern",
  "nell.need":
    "Nell wants to try a small light before anyone asks her to repair the great one. Find the cottage lens and bring one crafted good; the lens stays safely in the journal.",
  "nell.find": "Find the lens on the cottage shelf.",
  "nell.build": "Restore the workshop so Nell can use its tools.",
  "nell.payoff":
    "Nell fits the lens into a practice lantern. A small light now hangs outside the cottage. ‘A window first. Then we can ask better questions.’",
  "jun.task": "Something that will grow",
  "jun.need":
    "Jun would like to plant the cottage's salvaged seeds with you. This is shared work, with no ongoing gift or attendance requirement.",
  "jun.find": "Find the seed packet on the cottage shelf.",
  "jun.build": "Restore the garden.",
  "jun.payoff":
    "You and Jun plant the saved seeds. Flowers mark the bed, and the garden keeps the welcome you chose.",
};
export const tr = (key: string) => TEXT[key] ?? key;
export const RESIDENTS: {
  id: ResidentId;
  name: string;
  role: string;
  intro: string;
  requires: Condition[];
  options: {
    id: string;
    text: string;
    choice?: { id: ChoiceId; value: string };
  }[];
}[] = RESIDENT_IDS.map((id) => ({
  id,
  name: id[0].toUpperCase() + id.slice(1),
  role: `${id}.role`,
  intro: `${id}.intro`,
  requires: id === "jun" ? [{ kind: "building", id: "cottage" }] : [],
  options:
    id === "jun"
      ? [
          {
            id: "shared",
            text: "jun.shared",
            choice: { id: "jun.garden", value: "shared" },
          },
          {
            id: "quiet",
            text: "jun.quiet",
            choice: { id: "jun.garden", value: "quiet" },
          },
        ]
      : [{ id: "welcome", text: `${id}.answer` }],
}));
export const OBSERVATIONS: {
  id: string;
  title: string;
  text: string;
  requires: Condition[];
  grants: EvidenceId[];
}[] = [
  {
    id: "letter",
    title: "letter.title",
    text: "letter.text",
    requires: [{ kind: "building", id: "cottage" }],
    grants: ["letter"],
  },
  {
    id: "keepsakes",
    title: "keepsakes.title",
    text: "keepsakes.text",
    requires: [{ kind: "building", id: "cottage" }],
    grants: ["lens", "seeds"],
  },
];
export const QUESTS: Quest[] = [
  {
    id: "q1.roof",
    required: true,
    title: "roof.title",
    description: "roof.description",
    payoff: "roof.payoff",
    requires: [],
    objectives: [
      { text: "roof.build", condition: { kind: "building", id: "cottage" } },
      { text: "roof.read", condition: { kind: "evidence", id: "letter" } },
    ],
    reward: { wood: 2 },
  },
  {
    id: "q1.tools",
    resident: "mara",
    required: true,
    title: "tools.title",
    description: "tools.description",
    payoff: "tools.payoff",
    requires: ["q1.roof"],
    objectives: [
      { text: "tools.meet", condition: { kind: "introduced", id: "mara" } },
      { text: "tools.build", condition: { kind: "building", id: "workshop" } },
    ],
    reward: { stone: 1 },
  },
  {
    id: "q1.roots",
    resident: "jun",
    required: true,
    title: "roots.title",
    description: "roots.description",
    payoff: "roots.payoff",
    requires: ["q1.roof"],
    objectives: [
      { text: "roots.meet", condition: { kind: "introduced", id: "jun" } },
      { text: "roots.build", condition: { kind: "building", id: "garden" } },
    ],
    reward: { food: 2 },
  },
  {
    id: "q1.crossing",
    resident: "ivo",
    required: true,
    title: "crossing.title",
    description: "crossing.description",
    payoff: "crossing.payoff",
    requires: ["q1.tools", "q1.roots"],
    objectives: [
      { text: "crossing.meet", condition: { kind: "introduced", id: "ivo" } },
      {
        text: "crossing.build",
        condition: { kind: "building", id: "landing" },
      },
    ],
    reward: { wood: 2 },
  },
  {
    id: "personal.mara.tool",
    resident: "mara",
    required: false,
    deferred: true,
    title: "mara.task",
    description: "mara.need",
    payoff: "mara.payoff",
    requires: [],
    objectives: [
      { text: "mara.find", condition: { kind: "evidence", id: "marked-tool" } },
    ],
    reward: {},
  },
  {
    id: "personal.ivo.boat",
    resident: "ivo",
    required: false,
    deferred: true,
    title: "ivo.task",
    description: "ivo.need",
    payoff: "ivo.payoff",
    requires: [],
    objectives: [
      { text: "ivo.find", condition: { kind: "evidence", id: "carved-boat" } },
    ],
    reward: {},
  },
  {
    id: "personal.nell.lens",
    resident: "nell",
    required: false,
    cost: { goods: 1 },
    title: "nell.task",
    description: "nell.need",
    payoff: "nell.payoff",
    requires: [],
    objectives: [
      { text: "nell.find", condition: { kind: "evidence", id: "lens" } },
      { text: "nell.build", condition: { kind: "building", id: "workshop" } },
    ],
    reward: {},
  },
  {
    id: "personal.jun.seeds",
    resident: "jun",
    required: false,
    title: "jun.task",
    description: "jun.need",
    payoff: "jun.payoff",
    requires: [],
    objectives: [
      { text: "jun.find", condition: { kind: "evidence", id: "seeds" } },
      { text: "jun.build", condition: { kind: "building", id: "garden" } },
    ],
    reward: {},
  },
];
export const STORY = {
  residents: RESIDENTS,
  observations: OBSERVATIONS,
  quests: QUESTS,
  text: TEXT,
};
