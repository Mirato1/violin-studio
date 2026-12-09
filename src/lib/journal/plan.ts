import type { Instrument } from "./types";

/**
 * The three-month plan: milestones to tick off, grouped by instrument and stage.
 * Ids are stable keys into `JournalDoc.checks` and into the `Plan.items` messages.
 */
export interface PlanStage {
  id: "start" | "month1" | "month2" | "month3";
  items: string[];
}

export const PLAN: Record<Instrument, PlanStage[]> = {
  violin: [
    { id: "start", items: ["v0-1", "v0-2", "v0-3", "v0-4", "v0-5"] },
    { id: "month1", items: ["v1-1", "v1-2", "v1-3"] },
    { id: "month2", items: ["v2-1", "v2-2", "v2-3"] },
    { id: "month3", items: ["v3-1", "v3-2", "v3-3"] },
  ],
  piano: [
    { id: "month1", items: ["p1-1", "p1-2", "p1-3"] },
    { id: "month2", items: ["p2-1", "p2-2"] },
    { id: "month3", items: ["p3-1", "p3-2", "p3-3"] },
  ],
};

/** Daily routine blocks: message key and minutes. */
export const ROUTINE: Record<Instrument, { id: string; minutes: string }[]> = {
  violin: [
    { id: "sound", minutes: "5" },
    { id: "scales", minutes: "10" },
    { id: "technique", minutes: "10" },
    { id: "repertoire", minutes: "10–15" },
  ],
  piano: [
    { id: "pianoTechnique", minutes: "5" },
    { id: "sightReading", minutes: "10" },
    { id: "method", minutes: "10–15" },
  ],
};
