import type { AgencyClickMode } from "@/components/trip-map";

import type { AgencyEditorScreenRow, TripState } from "@/lib/trip-planner-types";

export function createTrip(stops: string[] = ["", ""]): TripState {
  return {
    stops,
    stopAgencyIds: stops.map(() => null),
    result: null,
    loading: false,
    updating: false,
    error: "",
  };
}

export function formatDistance(distanceMeters: number): string {
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

export function formatDuration(durationSeconds: number): string {
  const totalMinutes = Math.round(durationSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes} min`;
  }

  if (minutes === 0) {
    return `${hours} h`;
  }

  return `${hours} h ${minutes} min`;
}

export const THEME_STORAGE_KEY = "trip-planner-theme";

// Each leg (the segment between two consecutive stops) shares one base hue
// but shifts from a darker shade (first leg) to a lighter shade (last leg),
// so the trip reads as one color family while still letting you tell its
// legs apart.
const ROUTE_HUE = 212;

export function getLegColor(legIndex: number, legCount: number): string {
  const lightnessStart = 32;
  const lightnessEnd = 62;
  const progress = legCount > 1 ? legIndex / (legCount - 1) : 0;
  const lightness = lightnessStart + progress * (lightnessEnd - lightnessStart);
  return `hsl(${ROUTE_HUE}, 68%, ${lightness}%)`;
}

// The order the single toggle button cycles through on each click.
export const AGENCY_CLICK_MODES: AgencyClickMode[] = ["waypoint", "visited", "comment", "edit"];

export function nextAgencyClickMode(mode: AgencyClickMode): AgencyClickMode {
  const index = AGENCY_CLICK_MODES.indexOf(mode);
  return AGENCY_CLICK_MODES[(index + 1) % AGENCY_CLICK_MODES.length];
}

export const AGENCY_CLICK_MODE_LABEL: Record<AgencyClickMode, string> = {
  waypoint: "📍 Ajouter comme étape",
  visited: "✅ Basculer visité",
  comment: "💬 Ajouter un commentaire",
  edit: "✏️ Modifier une agence",
};

// One blank screen row, used to seed both a brand-new agency form and any
// existing agency that (unusually) has no screens recorded yet — an empty
// list with no rows at all would leave no obvious way to add the first one.
export function createBlankScreenRow(): AgencyEditorScreenRow {
  return { brand: "", model: "", count: "1" };
}
