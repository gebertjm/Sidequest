import { PROJECTS, RESOURCE_KEYS } from "./economy.ts";
import {
  STORY,
  EVIDENCE_IDS,
  CHOICES,
  CHOICE_OWNERS,
  type Condition,
} from "./storyContent.ts";

// A bounded, build-time graph audit. No authored expressions are evaluated.
export function validateStory(content: typeof STORY = STORY): void {
  const errors: string[] = [];
  const unique = (label: string, ids: string[]) => {
    if (new Set(ids).size !== ids.length)
      errors.push(`${label}: duplicate stable ID`);
  };
  const residents = new Set(content.residents.map((r) => r.id));
  const quests = new Map(content.quests.map((q) => [q.id, q]));
  unique("residents", [...content.residents.map((r) => r.id)]);
  unique(
    "quests",
    content.quests.map((q) => q.id),
  );
  unique(
    "observations",
    content.observations.map((o) => o.id),
  );
  const text = (id: string, key: string) => {
    if (!content.text[key]?.trim())
      errors.push(`${id}: missing text key ${key}`);
  };
  const conditions = (id: string, list: Condition[]) => {
    const values = new Map<string, string>();
    for (const c of list) {
      const valid =
        c.kind === "building"
          ? PROJECTS.some((p) => p.id === c.id)
          : c.kind === "introduced"
            ? residents.has(c.id as never)
            : c.kind === "evidence"
              ? EVIDENCE_IDS.some((e) => e === c.id)
              : c.kind === "quest"
                ? quests.has(c.id)
                : c.kind === "choice"
                  ? Object.entries(CHOICES).some(
                      ([id, options]) =>
                        id === c.id && options.some((v) => v === c.value),
                    )
                  : false;
      if (!valid) errors.push(`${id}: unknown ${c.kind} reference ${c.id}`);
      if (c.kind === "choice") {
        if (values.has(c.id) && values.get(c.id) !== c.value)
          errors.push(`${id}: incompatible choices for ${c.id}`);
        values.set(c.id, c.value);
      }
    }
  };
  for (const r of content.residents) {
    text(r.id, r.role);
    text(r.id, r.intro);
    conditions(r.id, r.requires);
    unique(
      `${r.id} options`,
      r.options.map((o) => o.id),
    );
    if (!r.options.length) errors.push(`${r.id}: introduction has no response`);
    for (const o of r.options) {
      text(r.id, o.text);
      if (o.choice) {
        conditions(r.id, [{ kind: "choice", ...o.choice }]);
        if (CHOICE_OWNERS[o.choice.id] !== r.id)
          errors.push(
            `${r.id}: choice ${o.choice.id} belongs to ${CHOICE_OWNERS[o.choice.id]}`,
          );
      }
      for (const [id, owner] of Object.entries(CHOICE_OWNERS))
        if (owner === r.id && o.choice?.id !== id)
          errors.push(`${r.id}: response ${o.id} must record ${id}`);
    }
  }
  for (const o of content.observations) {
    text(o.id, o.title);
    text(o.id, o.text);
    conditions(o.id, o.requires);
    for (const id of o.grants)
      if (!EVIDENCE_IDS.includes(id))
        errors.push(`${o.id}: unknown evidence ${id}`);
  }
  const dependencies = new Map<string, string[]>();
  for (const q of content.quests) {
    text(q.id, q.title);
    text(q.id, q.description);
    text(q.id, q.payoff);
    if (q.resident && !residents.has(q.resident))
      errors.push(`${q.id}: unknown resident ${q.resident}`);
    if (!q.objectives.length) errors.push(`${q.id}: missing objective`);
    for (const o of q.objectives) text(q.id, o.text);
    conditions(
      q.id,
      q.objectives.map((o) => o.condition),
    );
    const deps = [
      ...q.requires,
      ...q.objectives
        .filter((o) => o.condition.kind === "quest")
        .map((o) => o.condition.id),
    ];
    dependencies.set(q.id, deps);
    for (const id of deps)
      if (!quests.has(id)) errors.push(`${q.id}: unknown prerequisite ${id}`);
    for (const resource of [q.reward, q.cost ?? {}])
      for (const [key, value] of Object.entries(resource))
        if (
          !RESOURCE_KEYS.some((k) => k === key) ||
          !Number.isSafeInteger(value) ||
          value! < 0 ||
          value! > 100
        )
          errors.push(`${q.id}: invalid resource quantity ${key}`);
  }
  const visiting = new Set<string>(),
    visited = new Set<string>();
  function visit(id: string) {
    if (visiting.has(id)) {
      errors.push(`${id}: prerequisite cycle`);
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dep of dependencies.get(id) ?? []) visit(dep);
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of quests.keys()) visit(id);

  // Both exclusive welcome branches must retain every required quest. Follow
  // evidence sources, introductions and quests to a fixed point, never frames.
  const reachableAny = new Set<string>();
  for (const [id, values] of Object.entries(CHOICES))
    for (const value of values)
      if (
        !content.residents.some((r) =>
          r.options.some(
            (o) => o.choice?.id === id && o.choice.value === value,
          ),
        )
      )
        errors.push(`${id}: missing authored response for ${value}`);
  for (const branch of CHOICES["jun.garden"])
    for (const requiredOnly of [true, false]) {
      const introduced = new Set<string>(),
        evidence = new Set<string>(),
        completed = new Set<string>();
      const chosen = new Map<string, string>();
      const meets = (c: Condition) =>
        c.kind === "building"
          ? PROJECTS.some((p) => p.id === c.id)
          : c.kind === "introduced"
            ? introduced.has(c.id)
            : c.kind === "evidence"
              ? evidence.has(c.id)
              : c.kind === "quest"
                ? completed.has(c.id)
                : c.kind === "choice" && chosen.get(c.id) === c.value;
      let changed = true;
      while (changed) {
        const before = introduced.size + evidence.size + completed.size;
        for (const r of content.residents)
          if (r.requires.every(meets)) {
            const option = r.options.find(
              (o) => !o.choice || o.choice.value === branch,
            );
            if (!option) continue;
            introduced.add(r.id);
            if (option.choice)
              chosen.set(option.choice.id, option.choice.value);
          }
        for (const o of content.observations)
          if (o.requires.every(meets))
            for (const id of o.grants) evidence.add(id);
        for (const q of content.quests)
          if (
            !q.deferred &&
            (!requiredOnly || q.required) &&
            (!q.resident || introduced.has(q.resident)) &&
            q.requires.every((id) => completed.has(id)) &&
            q.objectives.every((o) => meets(o.condition))
          )
            completed.add(q.id);
        changed = before !== introduced.size + evidence.size + completed.size;
      }
      if (!requiredOnly) for (const id of completed) reachableAny.add(id);
      for (const q of content.quests)
        if (requiredOnly && q.required && !completed.has(q.id))
          errors.push(
            `${q.id}: unreachable required quest for jun.garden=${branch}`,
          );
    }
  for (const q of content.quests)
    if (!q.deferred && !q.required && !reachableAny.has(q.id))
      errors.push(`${q.id}: unreachable playable personal task`);
  if (errors.length)
    throw new Error(
      `Village content validation failed:\n${[...new Set(errors)].join("\n")}`,
    );
}
