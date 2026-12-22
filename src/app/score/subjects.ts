import { golferName, type Group, type Round, shortName } from "@/lib/db";
import { toMiniMatch, type Tournament } from "@/lib/live";
import { FORMAT_SCORING, SATURDAY_FORMATS, segmentOf, sideKey } from "@/lib/scoring";

export interface Subject {
  key: string;
  label: string;
  color: string;
  golfer_id: string | null;
  side_key: string | null;
}

export const HOLES = Array.from({ length: 18 }, (_, i) => i + 1);

/** Who/what gets a score on this hole, based on the round's format. */
export function subjectsFor(t: Tournament, round: Round, group: Group, hole: number): Subject[] {
  const color = (teamId: string) => t.teams.find((x) => x.id === teamId)?.color ?? "#999";
  const name = (id: string) => {
    const g = t.golfers.find((x) => x.id === id);
    return g ? golferName(g) : "";
  };
  const players = t.players.filter((p) => p.group_id === group.id);

  if (round.format === "team_scramble") {
    const teamId = players[0]?.team_id;
    if (!teamId) return [];
    return [{ key: teamId, label: t.teams.find((x) => x.id === teamId)?.name ?? "Team", color: color(teamId), golfer_id: null, side_key: teamId }];
  }

  if (round.format === "pairs_rotation") {
    const format = SATURDAY_FORMATS[segmentOf(hole)];
    const match = t.matches.find((m) => m.group_id === group.id && m.segment === segmentOf(hole));
    if (!match) return [];
    const sides = [toMiniMatch(match).sideA, toMiniMatch(match).sideB];
    if (FORMAT_SCORING[format] === "team") {
      return sides.map((s) => ({
        key: sideKey(s),
        label: s.golferIds.map(name).join(" & "),
        color: color(s.teamId),
        golfer_id: null,
        side_key: sideKey(s),
      }));
    }
    return sides.flatMap((s) => s.golferIds.map((g) => ({ key: g, label: name(g), color: color(s.teamId), golfer_id: g, side_key: null })));
  }

  return [...players]
    .sort((a, b) => (a.seed ?? 0) - (b.seed ?? 0))
    .map((p) => ({ key: p.golfer_id, label: name(p.golfer_id), color: color(p.team_id), golfer_id: p.golfer_id, side_key: null }));
}

/** On Sunday, show the rows as the matches being played on these holes ("Roake v Brash"). */
export type MatchRow = Tournament["matches"][number];

export function sectionsFor(t: Tournament, round: Round, group: Group, hole: number, subjects: Subject[]): { title: string | null; match?: MatchRow; subjects: Subject[] }[] {
  if (round.format !== "singles_rotation") return [{ title: null, subjects }];
  const last = (id: string) => shortName(t.golfers.find((g) => g.id === id), t.golfers);
  const matches = t.matches.filter((m) => m.group_id === group.id && m.segment === segmentOf(hole));
  if (!matches.length) return [{ title: null, subjects }];
  const used = new Set<string>();
  const sections = matches.map((m) => {
    const ids = [...m.side_a, ...m.side_b];
    ids.forEach((id) => used.add(id));
    return { title: `${m.side_a.map(last).join(" & ")} v ${m.side_b.map(last).join(" & ")}`, match: m, subjects: ids.map((id) => subjects.find((s) => s.key === id)).filter((s): s is Subject => !!s) };
  });
  const rest = subjects.filter((s) => !used.has(s.key));
  return rest.length ? [...sections, { title: "Not in a match on these holes", subjects: rest }] : sections;
}
