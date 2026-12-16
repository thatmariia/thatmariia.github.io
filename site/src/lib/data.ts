// Helpers over the exported public data (src/data/public.json, written by `folio export`).
import data from "../data/public.json";

export { data };

export type Link = { label: string; url: string };
export type Period = { title?: string; unit?: string; start?: string; end?: string; notes?: string[] };
export type Entry = { id?: string; title?: string; short?: string; url?: string; location?: string; periods: Period[]; links?: Link[]; related?: string[] };
export type Work = {
  id?: string; title: string; short?: string; authors: string[]; year: number; venue?: string;
  status: "in-progress" | "submitted" | "published"; doi?: string; url?: string; links?: Link[]; related?: string[];
};

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The content's only markup: **bold** and *italic*. */
export const markup = (s: string) =>
  escape(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// Non-breaking spaces, so a date range only wraps after the dash.
const date = (d: string) => (d.length > 4 ? `${MONTHS[+d.slice(5) - 1]}\u00a0${d.slice(0, 4)}` : d);

export const dates = (p: Period) =>
  !p.start ? "" : !p.end ? date(p.start) : `${date(p.start)}\u00a0– ${p.end === "present" ? "now" : date(p.end)}`;

/** From the start of an entry's first period to the end of its last one. */
export const entryDates = ({ periods }: Entry) => {
  if (periods.length === 1) return dates(periods[0]);
  const ends = periods.map((p) => p.end ?? p.start!).sort();  // "present" sorts after any year
  return dates({ start: periods.map((p) => p.start!).sort()[0], end: ends[ends.length - 1] });
};

export const isMe = (author: string) => data.profile.author_names.includes(author);

/** Long author lists are shortened, but always keep my own name visible. */
export function authors(list: string[]): string {
  const name = (a: string) => (isMe(a) ? `<strong>${escape(a)}</strong>` : escape(a));
  if (list.length <= 6) return list.map(name).join(", ");
  const me = list.findIndex(isMe);
  const shown = list.slice(0, 3).map(name);
  if (me >= 3) shown.push(`… ${name(list[me])}`);
  return `${shown.join(", ")} et al. (${list.length} authors)`;
}

export const workUrl = (w: Work) => (w.doi ? `https://doi.org/${w.doi}` : w.url);

export const STATUS = { "in-progress": "In progress", submitted: "Under review", published: "" } as const;

/** What one item of each section is called, e.g. in cross-links. */
export const KIND: Record<string, string> = {
  papers: "Paper", preprints: "Preprint", software: "Software", datasets: "Dataset",
  posters: "Poster", presentations: "Presentation", reports: "Report", publications: "Publication", theses: "Thesis",
  education: "Education", research: "Position", teaching: "Teaching", leadership: "Leadership",
  service: "Service", awards: "Award", funding: "Funding", events: "Event", outreach: "Outreach", other: "Experience",
  beyond: "Beyond science",
};

/** The site's pages, and which page each content section lives on. */
export const PAGES = [
  ["/", "Home"], ["/outputs/", "Public outputs"], ["/path/", "Path"], ["/events/", "Events"], ["/awards/", "Awards"], ["/beyond/", "Beyond science"],
] as const;
export const PAGE_OF: Record<string, string> = {
  papers: "/outputs/", preprints: "/outputs/", software: "/outputs/", datasets: "/outputs/", posters: "/outputs/",
  presentations: "/outputs/", reports: "/outputs/", publications: "/outputs/", theses: "/outputs/",
  education: "/path/", research: "/path/", teaching: "/path/", leadership: "/path/", service: "/path/",
  awards: "/awards/", funding: "/path/", other: "/path/", events: "/events/", outreach: "/events/", beyond: "/beyond/",
};

export const outputSections = ["publications", "software", "datasets", "posters", "presentations", "reports", "theses"]
  .map((key) => ({ id: key, title: key[0].toUpperCase() + key.slice(1), items: (data as any)[key] as Work[] }))
  .filter((s) => s.items.length);

/** Every linkable item by id: its kind, title, short title for links and a one-line summary for previews. */
export const refs: Record<string, { kind: string; title: string; short: string; summary: string; href: string }> = {};
for (const [section, items] of Object.entries(data)) {
  if (!(section in KIND)) continue;
  for (const item of items as (Entry | Work)[]) {
    if (!item.id) continue;
    if ("authors" in item) {
      const status = STATUS[item.status];
      refs[item.id] = {
        kind: KIND[section],
        href: `${PAGE_OF[section]}#${item.id}`,
        title: item.title,
        short: item.short ?? item.title,
        summary: [item.venue, status || item.year].filter(Boolean).join(" · "),
      };
    } else {
      const entry = item as Entry;
      const roles = entry.periods.map((p) => p.title).filter(Boolean), title = entry.title ?? roles.join(", ");
      refs[item.id] = {
        kind: KIND[section],
        href: `${PAGE_OF[section]}#${item.id}`,
        title,
        short: entry.short ?? title,
        summary: [entry.title ? roles.join(", ") : "", entry.location, entry.title ? entryDates(entry) : ""]
          .filter(Boolean).join(" · "),
      };
    }
  }
}

/** Current affiliations: organisations of ongoing research positions. */
export const affiliations = [
  ...new Set((data.research as Entry[]).filter((e) => e.periods.some((p) => p.end === "present")).map((e) => e.title!)),
];

export const firstSentence = (s: string) => s.split(/(?<=\.)\s/)[0].trim();

const today = new Date().toISOString().slice(0, 7);
export const isUpcoming = (e: Entry) => (e.periods[0].start ?? "") > today;
/** Soonest first. */
export const upcoming = (data.events as Entry[]).filter(isUpcoming).reverse();

export const pathSections = (
  [
    ["research", "Research", data.research],
    ["teaching", "Teaching", data.teaching], ["leadership", "Leadership", data.leadership], ["service", "Committees & service", data.service],
    ["funding", "Funding", data.funding], ["other", "Other", data.other],
  ] as [string, string, Entry[]][]
).map(([id, title, items]) => ({ id, title, items })).filter((s) => s.items.length);

export const studies = (data.education as Entry[]).flatMap((e) => e.periods.map((p) => p.title!));
export const thesisLinks = (data.education as Entry[]).flatMap((e) => e.related ?? []);

const WORK_SECTIONS = ["papers", "preprints", "software", "datasets", "posters", "presentations", "reports", "publications", "theses"];
/** Every output and event as a linkable item with its kind; works only have a year, events a month too. */
export const items = [
  ...WORK_SECTIONS.flatMap((section) => ((data as any)[section] as Work[]).map((w) => ({
    kind: KIND[section], title: w.title, href: w.id && refs[w.id] ? refs[w.id].href : PAGE_OF[section], year: w.year, month: undefined as number | undefined,
  }))),
  ...(["events", "outreach"] as const).flatMap((section) => (data[section] as Entry[]).map((e) => ({
    kind: KIND[section], title: e.title!, href: e.id && refs[e.id] ? refs[e.id].href : PAGE_OF[section],
    year: Number(e.periods[0].start!.slice(0, 4)), month: Number(e.periods[0].start!.slice(5, 7)) || undefined,
  }))),
];
