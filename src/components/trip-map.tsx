'use client';

import { useEffect, useRef } from 'react';

import {
  newScreensNeededForCount,
  totalNewScreensNeeded,
  splitInstalledAndStockCount,
  withoutKnownStock,
  newScreensNeededForHs,
  totalNewScreensNeededForHs,
} from '@/lib/screen-math';

type Coordinate = { lat: number; lon: number };

export type MapRoute = {
  id: string;
  color: string;
  geometry: Coordinate[];
  isActive: boolean;
};

export type AgencyMarkerScreen = {
  brand: string;
  model: string;
  count: number;
};

export type AgencyMarker = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  screens: AgencyMarkerScreen[];
  visited: boolean;
  // Free-text note for this agency (gate codes, contact names, anything
  // worth remembering). Empty string/undefined means "no comment yet".
  comment?: string;
  // State: 0 = unvisited, 1 = visited, 2 = orange (needs return)
  state?: number;
};

export type AgencyClickMode = 'visited' | 'waypoint' | 'comment' | 'edit';

type TripMapProps = {
  routes: MapRoute[];
  activeStops: Coordinate[];
  agencyMarkers?: AgencyMarker[];
  // Agency IDs currently used as a stop somewhere in the trip — these
  // markers get a distinct "selected" color instead of the default
  // visited/not-visited green-or-purple, and revert automatically once the
  // agency is no longer a stop.
  selectedAgencyIds?: Set<string>;
  // Which action a marker click performs right now — purely cosmetic here
  // (controls the tooltip hint text), the parent decides the actual
  // behavior in onAgencyClick.
  agencyClickMode?: AgencyClickMode;
  // Called with the full agency when its marker is clicked. Parent owns
  // what that means (toggle visited vs. insert as a waypoint) and any
  // persistence — this component just reports the click.
  onAgencyClick?: (agency: AgencyMarker) => void;
  // When set (only true once the hidden click-sequence in page.tsx has
  // been triggered and the photos have been fetched from Redis), every
  // non-HQ agency marker renders as one of these two photos instead of a
  // plain dot — still tinted per status so the map reads the same way.
  easterEggImages?: { marc: string; nicolas: string; tao: string } | null;
  // True after a successful trip calculation, used to trigger a single
  // recentering of the map to fit the new route.
  justCalculated?: boolean;
  // Callback to reset the justCalculated flag after recentering.
  onJustCalculated?: () => void;
};

// Épinal is the head office, not just another agency — it gets its own
// house-shaped marker (see renderAgencyMarkers) instead of the regular
// visited/not-visited dot so it stands out on the map at a glance. Matched
// by name rather than a hardcoded id since we don't control how ids are
// generated from the source spreadsheet; accents/case are normalized away
// so "Épinal", "epinal", "ÉPINAL", etc. all match.
function isHeadquarters(agency: Pick<AgencyMarker, 'name'>): boolean {
  const normalized = agency.name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
  return normalized.includes('epinal');
}

// Inline house glyph for the headquarters marker. Uses currentColor so it
// picks up the color set on the wrapping .agencyHqMarker div in CSS.
const HOUSE_ICON_SVG = `
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
    <path d="M12 2.6 1.5 11h3V21h6v-6h3v6h6V11h3L12 2.6Z" />
  </svg>
`;

// Keeps the hover tooltip compact even for a long comment — the full text
// is always available in the comment mode popup, this is just a preview.
function truncateForTooltip(value: string, maxLength = 140): string {
  const trimmed = value.trim();
  return trimmed.length > maxLength ? `${trimmed.slice(0, maxLength - 1)}…` : trimmed;
}

// Escapes text dropped into a Leaflet tooltip's HTML string so agency/screen
// names can never break out of the markup they're rendered into.
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, "'");
}

function buildAgencyTooltipHtml(agency: AgencyMarker, mode: AgencyClickMode, isSelected: boolean): string {
  const screensHtml = agency.screens
    .map((screen) => {
      const label = `${escapeHtml(screen.brand)} ${escapeHtml(screen.model)}`;
      const suffix = screen.count > 1 ? ` &times;${screen.count}` : '';
      const { installedCount, stockCount, hsCount, hsNeedingReplacementCount } = splitInstalledAndStockCount(
        agency.name,
        screen,
      );
      // Regular installed-pairing need, PLUS a matching new pair for any
      // HS unit of this screen flagged `needsReplacement: true` — mirrors
      // how agencyNewScreensTally/totalNewScreens combine the two in
      // page.tsx, so the tooltip's per-line figure doesn't undercount.
      const newNeeded =
        newScreensNeededForCount(installedCount, screen.brand) + newScreensNeededForHs(hsNeedingReplacementCount);
      const newNeededHtml = newNeeded > 0 ? ` <span class="agencyTooltipNew">+${newNeeded} neuf${newNeeded > 1 ? 's' : ''}</span>` : '';
      // Known unused stock (see lib/screen-math.ts) never needs a new
      // screen, but it's still worth flagging on the marker so it's clear
      // why this unit isn't contributing to the "+N neuf" figure above.
      const stockHtml = stockCount > 0 ? ` <span class="agencyTooltipStock">${stockCount} en stock</span>` : '';
      // Known HS/broken units get their own distinct (danger-colored) badge
      // — unlike stock, they're never a candidate for pairing/redeployment,
      // just a straightforward "pick this up" flag. Units flagged
      // `needsReplacement: true` get an extra sub-badge, matching the "à
      // remplacer" badge in page.tsx's leftoverScreensTally list.
      const hsHtml =
        hsCount > 0
          ? ` <span class="agencyTooltipHs">${hsCount} HS</span>${
              hsNeedingReplacementCount > 0
                ? ` <span class="agencyTooltipHs agencyTooltipHsReplace">${
                    hsNeedingReplacementCount === hsCount ? 'à remplacer' : `${hsNeedingReplacementCount} à remplacer`
                  }</span>`
                : ''
            }`
          : '';
      return `<li>${label}${suffix}${newNeededHtml}${stockHtml}${hsHtml}</li>`;
    })
    .join('');

  const statusHtml =
    agency.state === 2
      ? `<span class="agencyTooltipStatus orange">⚠️ À retourner</span>`
      : agency.visited
        ? `<span class="agencyTooltipStatus visited">&#10003; Visitée</span>`
        : `<span class="agencyTooltipStatus">Non visitée</span>`;

  const commentHtml = agency.comment?.trim()
    ? `<span class="agencyTooltipComment">💬 ${escapeHtml(truncateForTooltip(agency.comment))}</span>`
    : '';

  const hintText =
    mode === 'waypoint'
      ? 'Cliquez sur le marqueur pour l\'ajouter comme prochaine étape'
      : mode === 'comment'
        ? agency.comment?.trim()
          ? 'Cliquez sur le marqueur pour modifier le commentaire'
          : 'Cliquez sur le marqueur pour ajouter un commentaire'
        : mode === 'edit'
          ? 'Cliquez sur le marqueur pour modifier cette agence'
          : 'Cliquez sur le marqueur pour basculer visité';

  const totalNew =
    totalNewScreensNeeded(withoutKnownStock(agency.name, agency.screens)) +
    totalNewScreensNeededForHs(agency.name, agency.screens);
  const totalNewHtml =
    totalNew > 0 ? `<span class="agencyTooltipNewTotal">${totalNew} écran${totalNew > 1 ? 's' : ''} neuf${totalNew > 1 ? 's' : ''} nécessaire${totalNew > 1 ? 's' : ''}</span>` : '';

  const selectedHtml = isSelected ? `<span class="agencyTooltipNewTotal">📍 Sur l'itinéraire</span>` : '';
  const hqHtml = isHeadquarters(agency) ? `<span class="agencyTooltipHq">🏠 Siège</span>` : '';

  return `
    <div class="agencyTooltip">
      <strong>${escapeHtml(agency.name)}</strong>
      <span class="agencyTooltipAddress">${escapeHtml(agency.address)}</span>
      ${hqHtml}
      ${selectedHtml}
      ${statusHtml}
      <ul class="agencyTooltipScreens">${screensHtml}</ul>
      ${totalNewHtml}
      ${commentHtml}
      <span class="agencyTooltipHint">${hintText}</span>
    </div>
  `;
}

// Stable reference for the "nothing selected" default, so omitting the prop
// doesn't create a brand-new Set every render and retrigger the marker
// effect below for no reason.
const EMPTY_SELECTION: Set<string> = new Set();

// grayscale -> sepia -> hue-rotate is the classic "duotone" trick: it maps
// the whole photo onto one hue instead of leaving skin tones/backgrounds
// their original color, so each icon still reads at a glance as
// blue/green/purple the same way the plain dot markers do.
const EASTER_EGG_FILTERS: Record<AgencyStatus, string> = {
  selected: 'grayscale(1) brightness(0.95) sepia(1) hue-rotate(178deg) saturate(6)',
  visited: 'grayscale(1) brightness(1.05) sepia(1) hue-rotate(68deg) saturate(4.5)',
  orange: 'grayscale(1) brightness(1.05) sepia(1) hue-rotate(45deg) saturate(5)', // orange hue
  unvisited: 'grayscale(1) brightness(0.92) sepia(1) hue-rotate(222deg) saturate(5)',
};

const EASTER_EGG_RING: Record<AgencyStatus, string> = {
  selected: '#1d4ed8',
  visited: '#16a34a',
  orange: '#f59e0b', // orange
  unvisited: '#7c3aed',
};

function agencyStatus(agency: AgencyMarker, isSelected: boolean): AgencyStatus {
  if (isSelected) return 'selected';
  if (agency.state === 2) return 'orange';
  return agency.visited ? 'visited' : 'unvisited';
}

type AgencyStatus = 'selected' | 'visited' | 'unvisited' | 'orange';

export function TripMap({
  routes,
  activeStops,
  agencyMarkers = [],
  selectedAgencyIds = EMPTY_SELECTION,
  agencyClickMode = 'visited',
  onAgencyClick,
  easterEggImages = null,
  justCalculated = false,
  onJustCalculated,
}: TripMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const routeLayerGroupRef = useRef<import('leaflet').LayerGroup | null>(null);
  const stopLayerRef = useRef<import('leaflet').LayerGroup | null>(null);
  const agencyLayerRef = useRef<import('leaflet').LayerGroup | null>(null);
  // The click handler closes over onAgencyClick; keeping the latest
  // callback in a ref means the agency-marker effect below doesn't need to
  // depend on it (and therefore doesn't need to redraw markers just because
  // the parent re-created the callback).
  const onAgencyClickRef = useRef(onAgencyClick);
  // Genuine per-agency three-way roll (marc vs. nicolas vs. tao), rolled
  // once the first time that agency is drawn with the egg on and cached
  // here so it stays put across re-renders instead of re-rolling (or worse,
  // correlating with however agency ids happen to be generated) every
  // redraw.
  const easterEggAssignmentsRef = useRef<Map<string, 'marc' | 'nicolas' | 'tao'>>(new Map());
  // Counts clicks on the headquarters (Épinal) marker specifically. Lives
  // outside the marker-render effect (which reruns and rebuilds every
  // marker whenever agencyMarkers/agencyClickMode/selectedAgencyIds
  // change) so the count survives those rebuilds instead of resetting to 0
  // every time the parent re-renders the marker list.
  const hqClickCountRef = useRef(0);

  useEffect(() => {
    onAgencyClickRef.current = onAgencyClick;
  }, [onAgencyClick]);

  useEffect(() => {
    let isMounted = true;

    async function initializeMap() {
      if (!mapContainerRef.current || mapRef.current) {
        return;
      }

      const L = await import('leaflet');

      if (!isMounted || !mapContainerRef.current) {
        return;
      }

      const map = L.map(mapContainerRef.current, {
        center: [46.5, 2.2],
        zoom: 6,
        zoomControl: false,
      });

      const roadLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      });

      roadLayer.addTo(map);

      routeLayerGroupRef.current = L.layerGroup().addTo(map);
      stopLayerRef.current = L.layerGroup().addTo(map);
      agencyLayerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
    }

    initializeMap();

    return () => {
      isMounted = false;
      mapRef.current?.remove();
      mapRef.current = null;
      routeLayerGroupRef.current = null;
      stopLayerRef.current = null;
      agencyLayerRef.current = null;
    };
  }, []);

  // Agency markers are static reference data (independent of the routes
  // being planned), so they get their own effect keyed only on the list
  // itself rather than being redrawn every time a route changes.
  useEffect(() => {
    async function renderAgencyMarkers() {
      if (!mapRef.current || !agencyLayerRef.current) {
        return;
      }

      const L = await import('leaflet');
      const agencyLayer = agencyLayerRef.current;
      agencyLayer.clearLayers();

      agencyMarkers.forEach((agency) => {
        const isSelected = selectedAgencyIds.has(agency.id);

        // The headquarters gets a house-shaped icon marker instead of the
        // regular circle so it's unmistakable at a glance, regardless of
        // its visited/selected state. It still uses L.marker (not
        // circleMarker) since divIcon needs a regular marker to attach to.
        if (isHeadquarters(agency)) {
          const hasComment = Boolean(agency.comment?.trim());
          const hqIcon = L.divIcon({
            className: 'agencyHqIconWrapper',
            html: `<div class="agencyHqMarker${isSelected ? ' selected' : ''}${hasComment ? ' hasComment' : ''}">${HOUSE_ICON_SVG}</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 26],
            tooltipAnchor: [0, -22],
          });

          const hqMarker = L.marker([agency.lat, agency.lon], { icon: hqIcon });

          hqMarker.bindTooltip(buildAgencyTooltipHtml(agency, agencyClickMode, isSelected), {
            direction: 'top',
            sticky: true,
            opacity: 1,
            className: 'agencyTooltipWrapper',
          });

          hqMarker.on('click', () => {
            onAgencyClickRef.current?.(agency);

            // Easter egg: the 10th click on the Épinal HQ marker redirects
            // to the restaurant menu instead of (in addition to) doing the
            // normal visited/waypoint/comment action above.
            hqClickCountRef.current += 1;
            if (hqClickCountRef.current >= 10) {
              hqClickCountRef.current = 0;
              window.location.href = 'https://le-capri.com/';
            }
          });

          hqMarker.addTo(agencyLayer);
          return;
        }

        const status = agencyStatus(agency, isSelected);
        let style: any;
        if (isSelected) {
          style = {
            // Selected (currently used as a stop somewhere in the trip) —
            // stands out from both the visited-green and
            // not-visited-purple defaults, and reverts automatically once
            // it's no longer a stop.
            radius: 9,
            color: '#1d4ed8',
            weight: 3,
            fillColor: '#3b82f6',
            fillOpacity: 0.95,
          };
        } else if (agency.state === 2) {
          // Orange / needs return
          style = {
            radius: 7,
            color: '#f59e0b',
            weight: 2,
            fillColor: '#fbbf24',
            fillOpacity: 0.9,
          };
        } else if (agency.visited) {
          style = {
            radius: 7,
            color: '#16a34a',
            weight: 2,
            fillColor: '#4ade80',
            fillOpacity: 0.9,
          };
        } else {
          style = {
            radius: 7,
            color: '#7c3aed',
            weight: 2,
            fillColor: '#a78bfa',
            fillOpacity: 0.85,
          };
        }

        // A dashed ring is layered on top of (not instead of) the
        // visited/selected color above — the two states are independent,
        // so a marker can be both "visited" and "has a comment" at once.
        const hasComment = Boolean(agency.comment?.trim());

        if (easterEggImages) {
          const size = isSelected ? 34 : 28;

          let assignment = easterEggAssignmentsRef.current.get(agency.id);
          if (!assignment) {
            const roll = Math.random();
            assignment = roll < 1 / 3 ? 'marc' : roll < 2 / 3 ? 'nicolas' : 'tao';
            easterEggAssignmentsRef.current.set(agency.id, assignment);
          }
          const src = easterEggImages[assignment];
          const eggIcon = L.divIcon({
            className: 'agencyEasterEggIconWrapper',
            html: `<img class="agencyEasterEggIcon" src="${src}" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;display:block;filter:${
              EASTER_EGG_FILTERS[status]
            };border:3px solid ${EASTER_EGG_RING[status]};box-shadow:0 2px 6px rgba(0,0,0,0.35);${
              hasComment ? 'outline:2px dashed #ffffff;outline-offset:2px;' : ''
            }" alt="" />`,
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
            tooltipAnchor: [0, -(size / 2 + 4)],
          });

          const eggMarker = L.marker([agency.lat, agency.lon], { icon: eggIcon });

          eggMarker.bindTooltip(buildAgencyTooltipHtml(agency, agencyClickMode, isSelected), {
            direction: 'top',
            sticky: true,
            opacity: 1,
            className: 'agencyTooltipWrapper',
          });

          eggMarker.on('click', () => {
            onAgencyClickRef.current?.(agency);
          });

          eggMarker.addTo(agencyLayer);
          return;
        }

        const marker = L.circleMarker([agency.lat, agency.lon], {
          ...style,
          dashArray: hasComment ? '3,3' : undefined,
        });

        marker.bindTooltip(buildAgencyTooltipHtml(agency, agencyClickMode, isSelected), {
          direction: 'top',
          sticky: true,
          opacity: 1,
          className: 'agencyTooltipWrapper',
        });

        marker.on('click', () => {
          onAgencyClickRef.current?.(agency);
        });

        marker.addTo(agencyLayer);
      });
    }

    renderAgencyMarkers();
  }, [agencyMarkers, agencyClickMode, selectedAgencyIds, easterEggImages]);

  // Center the map to fit the route after a successful trip calculation.
  useEffect(() => {
    if (!mapRef.current || !justCalculated) {
      return;
    }

    (async () => {
      const L = await import('leaflet');
      const map = mapRef.current;
      if (!map) return;

      const stops = activeStops;
      const routesList = routes;

      const allLatLngs: [number, number][] = [];
      routesList.forEach((route) => {
        const latLngs = route.geometry.map((point) => [point.lat, point.lon] as [number, number]);
        if (latLngs.length < 2) {
          return;
        }

        allLatLngs.push(...latLngs);
      });

      const stopLatLngs = activeStops.map((stop) => [stop.lat, stop.lon] as [number, number]);
      const boundsPoints = allLatLngs.length > 1 ? allLatLngs : stopLatLngs;

      if (boundsPoints.length > 1) {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [32, 32] });
      } else if (stopLatLngs.length > 0) {
        map.fitBounds(L.latLngBounds(stopLatLngs), { padding: [32, 32], maxZoom: 11 });
      }
    })();

    // Reset the flag so we don't center again until the next calculation.
    onJustCalculated?.();
  }, [justCalculated, onJustCalculated, activeStops, routes]);

  useEffect(() => {
    async function renderRoutes() {
      if (!mapRef.current || !routeLayerGroupRef.current || !stopLayerRef.current) {
        return;
      }

      const L = await import('leaflet');
      const map = mapRef.current;
      const routeLayerGroup = routeLayerGroupRef.current;
      const stopLayer = stopLayerRef.current;

      routeLayerGroup.clearLayers();

      // Draw inactive/older routes first so the currently selected one is
      // always drawn on top and stands out.
      const orderedRoutes = [...routes].sort((a, b) => Number(a.isActive) - Number(b.isActive));
      const allLatLngs: [number, number][] = [];

      orderedRoutes.forEach((route) => {
        const latLngs = route.geometry.map((point) => [point.lat, point.lon] as [number, number]);
        if (latLngs.length < 2) {
          return;
        }

        allLatLngs.push(...latLngs);

        // Non-active routes stay clearly visible (not just a faint hint) —
        // only noticeably thinner/lighter than the active route, not washed out.
        L.polyline(latLngs, {
          color: route.color,
          weight: route.isActive ? 6 : 4.5,
          opacity: route.isActive ? 0.95 : 0.8,
        }).addTo(routeLayerGroup);
      });

      stopLayer.clearLayers();
      activeStops.forEach((stop, index) => {
        L.circleMarker([stop.lat, stop.lon], {
          radius: 6,
          color: index === 0 ? '#16a34a' : index === activeStops.length - 1 ? '#dc2626' : '#1f2937',
          fillColor: '#ffffff',
          fillOpacity: 0.9,
          weight: 3,
        }).addTo(stopLayer);
      });
    }

    renderRoutes();
  }, [routes, activeStops]);

  return <div className="mapViewport" ref={mapContainerRef} aria-label="Road trip map" />;
}