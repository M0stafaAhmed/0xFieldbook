// Presentation-only identities. Never used to derive technical facts or route content.
export const SECTION_IDS = ["home", "machines", "methodology", "poc-library", "lessons", "timeline", "exam", "search"] as const;
export type SectionId = typeof SECTION_IDS[number];
export const SECTION_LABELS: Record<SectionId, string> = {
  home: "Fieldbook", machines: "Machine dossiers", methodology: "Methodology",
  "poc-library": "Reusable PoCs", lessons: "Difficulties & Lessons",
  timeline: "Examination Timeline", exam: "Examination Context", search: "Search",
};
export function sectionFor(route: string): SectionId {
  const segment = route.split("/").filter(Boolean)[0] ?? "home";
  return (SECTION_IDS as readonly string[]).includes(segment) ? segment as SectionId : "home";
}
