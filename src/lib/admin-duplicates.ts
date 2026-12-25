/** Copies are editable drafts; identities and bookings never carry over. */
export function copyName(name: string, existing: readonly string[]): string {
  let number = 1;
  let candidate: string;
  do {
    const suffix = number === 1 ? " — копия" : ` — копия ${number}`;
    candidate = `${name.slice(0, 120 - suffix.length)}${suffix}`;
    number += 1;
  } while (existing.includes(candidate));
  return candidate;
}

export function duplicateGroup<T extends { id: string | null; theme: string; seatsTaken: number; published: boolean; file: File | null }>(form: T): T {
  return { ...form, id: null, theme: copyName(form.theme, []), seatsTaken: 0, published: false, file: null };
}

export function duplicateWorkshop<T extends { isNew: boolean; goal: string; published: boolean; file: File | null; secondFile: File | null; tags: string[] }>(form: T, existing: readonly string[]): T {
  return { ...form, isNew: true, goal: copyName(form.goal, existing), published: false, file: null, secondFile: null, tags: [...form.tags] };
}