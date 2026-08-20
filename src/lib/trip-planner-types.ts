export type Coordinate = { lat: number; lon: number };

export type TripLeg = {
  from: string;
  to: string;
  distanceMeters: number;
  durationSeconds: number;
  geometry: Coordinate[];
};

export type GeocodedStop = {
  displayName: string;
  coordinate: Coordinate;
};

export type TripResponse = {
  stops: GeocodedStop[];
  legs: TripLeg[];
  totals: {
    distanceMeters: number;
    durationSeconds: number;
  };
  routeGeometry: Coordinate[];
};

export type TripState = {
  stops: string[];
  // Parallel array to `stops` — holds the agency id for any stop that was
  // inserted by clicking an agency marker (in "waypoint" mode), or null for
  // a plain typed/autocompleted address. Kept in lockstep with every
  // operation that touches `stops` (add/remove/move/edit) so the screen
  // tally below always reflects exactly the agencies currently in the
  // itinerary — no more, no less.
  stopAgencyIds: (string | null)[];
  result: TripResponse | null;
  // true only while an explicit, user-triggered calculation is in flight
  loading: boolean;
  // true while a silent, background auto-recalculation is in flight
  updating: boolean;
  error: string;
};

export type Theme = "light" | "dark";

export type AgencyEditorScreenRow = { brand: string; model: string; count: string };

export type SavedAgencyResponse = {
  id: string;
  name: string;
  address: string;
  screens: { brand: string; model: string; count: number }[];
  lat: number;
  lon: number;
};

// Images live in Redis, not the repo (see app/api/easter-egg/route.ts) —
// fetched only once someone actually finds the hidden trigger below.
export type EasterEggImages = { marc: string; nicolas: string; tao: string };
