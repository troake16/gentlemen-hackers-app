import type { CourseNine } from "@/lib/db";

/** Tee sets offered by every nine in the list, in the order the first nine lists them. */
export function sharedTeeNames(nines: CourseNine[]): string[] {
  if (!nines.length) return [];
  return Object.keys(nines[0].yardages).filter((name) => nines.every((n) => n.yardages[name]?.length === 9));
}

export function comboTeeName(front: CourseNine, back: CourseNine, tee: string): string {
  return `${front.name} / ${back.name} · ${tee}`;
}

function nineHandicap(nine: CourseNine, partner: CourseNine): number[] | null {
  return nine.handicap_with[partner.name] ?? nine.handicap;
}

/** The 18-hole tees row for playing `front` then `back` from the `tee` tee set. */
export function buildComboTee(front: CourseNine, back: CourseNine, tee: string) {
  const fy = front.yardages[tee];
  const by = back.yardages[tee];
  const fh = nineHandicap(front, back);
  const bh = nineHandicap(back, front);
  return {
    course_id: front.course_id,
    name: comboTeeName(front, back, tee),
    par: [...front.par, ...back.par],
    yardage: fy && by ? [...fy, ...by] : null,
    handicap: fh && bh ? [...fh, ...bh] : null,
  };
}
