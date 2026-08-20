"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { newScreensNeededForCount, newScreensNeededForHs } from "@/lib/screen-math";

type ScreenTallyItem = {
  brand: string;
  model: string;
  count: number;
  stockCount: number;
  hsCount: number;
  hsNeedingReplacementCount: number;
};

type LeftoverScreenTallyItem = ScreenTallyItem & { leftover: number };

type AgencyNewScreensRow = { id: string; name: string; newScreens: number };

type AgencyCommentRow = { id: string; name: string; comment: string };

type ScreenTallyPanelProps = {
  screenTally: ScreenTallyItem[];
  totalNewScreens: number;
  totalNewScreensNoPooling: number;
  hqStockScreens: { brand: string; model: string }[] | undefined;
  usefulHqStock: { brand: string; model: string }[];
  hqStockNewScreensSavings: number;
  agencyCommentsTally: AgencyCommentRow[];
  agencyNewScreensTally: AgencyNewScreensRow[];
  leftoverScreensTally: LeftoverScreenTallyItem[];
  mobileTallyOpen: boolean;
  onToggleMobileTally: () => void;
};

// Full recap of screens needed for the currently-selected trip, shown as a
// floating "island" on desktop and a collapsible bottom sheet on mobile.
// Owns its own "i" info popover (explaining the two new-screens totals)
// since that popover is only ever relevant here.
export function ScreenTallyPanel({
  screenTally,
  totalNewScreens,
  totalNewScreensNoPooling,
  hqStockScreens,
  usefulHqStock,
  hqStockNewScreensSavings,
  agencyCommentsTally,
  agencyNewScreensTally,
  leftoverScreensTally,
  mobileTallyOpen,
  onToggleMobileTally,
}: ScreenTallyPanelProps) {
  // Whether the little "i" popover explaining the two new-screens totals
  // (pooled vs. per-agency) is open.
  const [screenTotalsInfoOpen, setScreenTotalsInfoOpen] = useState(false);
  // The "i" button that anchors the popover, and the popover itself. Both
  // are measured in the layout effect below so the popover can be
  // positioned with fixed (viewport) coordinates instead of being laid out
  // relative to a scrolling ancestor — see that effect for why.
  const infoButtonRef = useRef<HTMLButtonElement>(null);
  const infoTooltipRef = useRef<HTMLSpanElement>(null);
  const [infoTooltipStyle, setInfoTooltipStyle] = useState<{ top: number; left: number } | null>(null);

  // The popover used to be `position: absolute` inside `.tallyInfoRow`,
  // anchored to the top-left of that row. Two problems with that:
  //   1. It always opened downward from the row, not centered on the "i"
  //      button, so on a short popover it looked top-heavy.
  //   2. `.tallyInfoRow` lives inside `.topIslandLeft` / `.resultsCard`,
  //      which scroll (`overflow: auto`, see globals.css) on the mobile
  //      bottom-sheet layout. An absolutely positioned descendant is
  //      clipped to that scrolling box's bounds, so if the popover would
  //      render below the currently-scrolled-into-view area, it was simply
  //      cut off — the user had to scroll the *sheet* to reveal it.
  // Fixing both: compute the button's position with getBoundingClientRect,
  // then place the popover with `position: fixed` in viewport coordinates.
  // It's placed just below the button (never on top of it — otherwise it
  // covers the one control that closes it), falling back to just above,
  // and finally to whichever side has more room if it doesn't fully fit
  // either way, clamped so it stays as legible as possible.
  useLayoutEffect(() => {
    if (!screenTotalsInfoOpen) {
      setInfoTooltipStyle(null);
      return;
    }

    const button = infoButtonRef.current;
    if (!button) {
      return;
    }

    const buttonRect = button.getBoundingClientRect();
    const margin = 12;
    const gap = 8;
    const tooltipWidth = infoTooltipRef.current?.offsetWidth ?? Math.min(280, window.innerWidth * 0.9);
    const tooltipHeight = infoTooltipRef.current?.offsetHeight ?? 0;

    // Horizontal: same left edge as the button, clamped so it can't run
    // off either side of the viewport.
    let left = buttonRect.left;
    left = Math.min(left, window.innerWidth - tooltipWidth - margin);
    left = Math.max(left, margin);

    // Vertical: prefer just below the button; if it doesn't fully fit
    // there, try just above; if it fits fully in neither, use whichever
    // side has more room and clamp to the viewport.
    const spaceBelow = window.innerHeight - buttonRect.bottom - margin;
    const spaceAbove = buttonRect.top - margin;

    let top: number;
    if (tooltipHeight <= spaceBelow) {
      top = buttonRect.bottom + gap;
    } else if (tooltipHeight <= spaceAbove) {
      top = buttonRect.top - gap - tooltipHeight;
    } else if (spaceBelow >= spaceAbove) {
      top = Math.min(buttonRect.bottom + gap, window.innerHeight - tooltipHeight - margin);
    } else {
      top = Math.max(buttonRect.top - gap - tooltipHeight, margin);
    }

    setInfoTooltipStyle({ top, left });
  }, [screenTotalsInfoOpen]);

  // Closes the popover the instant the user interacts with anything else —
  // clicking or tapping elsewhere (including on the popover's own text,
  // which isn't interactive), typing, scrolling, or resizing the window.
  // The "i" button itself is excluded so its own onClick can toggle the
  // popover without this effect fighting it (both firing on the same
  // click would otherwise cancel each other out: this closes it on
  // pointerdown, then the button's click reopens it).
  useEffect(() => {
    if (!screenTotalsInfoOpen) {
      return;
    }

    const closeUnlessButton = (event: Event) => {
      const button = infoButtonRef.current;
      if (button && event.target instanceof Node && button.contains(event.target)) {
        return;
      }
      setScreenTotalsInfoOpen(false);
    };

    document.addEventListener("pointerdown", closeUnlessButton, true);
    document.addEventListener("keydown", closeUnlessButton, true);
    window.addEventListener("scroll", closeUnlessButton, true);
    window.addEventListener("resize", closeUnlessButton);

    return () => {
      document.removeEventListener("pointerdown", closeUnlessButton, true);
      document.removeEventListener("keydown", closeUnlessButton, true);
      window.removeEventListener("scroll", closeUnlessButton, true);
      window.removeEventListener("resize", closeUnlessButton);
    };
  }, [screenTotalsInfoOpen]);

  if (screenTally.length === 0) {
    return null;
  }

  // Selecting an agency (whether visited or marked to revisit) never
  // changes what this panel shows — it's always the normal full tally.
  return (
    <div className={`topIslandLeft${mobileTallyOpen ? " sheetOpen" : ""}`}>
      <button
        type="button"
        className="sheetHandle"
        aria-label={mobileTallyOpen ? "Réduire le récapitulatif des écrans" : "Afficher le récapitulatif des écrans"}
        aria-expanded={mobileTallyOpen}
        onClick={onToggleMobileTally}
      >
        <span className="sheetHandleBar" aria-hidden="true"><span></span><span></span><span></span></span>
        <span className="sheetHandleLabel">
          Écrans{totalNewScreens > 0 ? ` — ${totalNewScreens} neuf${totalNewScreens > 1 ? "s" : ""}` : ""}
        </span>
      </button>
      <section className="resultsCard" aria-live="polite">
        <h2>Écrans pour l'ensemble du road trip</h2>
        <ul className="screenTallyList">
          {screenTally
            .filter((item) => item.count > 0 || item.hsNeedingReplacementCount > 0)
            .map((item) => {
              const newNeeded =
                newScreensNeededForCount(item.count, item.brand) +
                newScreensNeededForHs(item.hsNeedingReplacementCount);
              return (
                <li key={`${item.brand}-${item.model}`}>
                  {item.brand} {item.model}
                  {item.count > 1 ? ` ×${item.count}` : ""}
                  {newNeeded > 0 ? (
                    <>
                      {" — "}
                      <strong>{newNeeded}</strong> écran{newNeeded > 1 ? "s" : ""} neuf
                      {newNeeded > 1 ? "s" : ""} à préparer
                    </>
                  ) : null}
                </li>
              );
            })}
        </ul>
        {totalNewScreens > 0 ? (
          <p>
            Total d'écrans neufs à préparer : <strong>{totalNewScreens}</strong>
          </p>
        ) : null}
        {totalNewScreensNoPooling > 0 ? (
          <p className="tallyInfoRow">
            Total sans mutualisation entre agences :{" "}
            <span className="tallyValueWithInfo">
              <strong>{totalNewScreensNoPooling}</strong>
              <button
                type="button"
                ref={infoButtonRef}
                className="infoButton"
                aria-label="Explication des deux totaux d'écrans neufs"
                aria-expanded={screenTotalsInfoOpen}
                onClick={() => setScreenTotalsInfoOpen((open) => !open)}
              >
                i
              </button>
            </span>
            {screenTotalsInfoOpen ? (
              <span
                className="infoTooltip"
                role="note"
                ref={infoTooltipRef}
                style={
                  infoTooltipStyle
                    ? { top: infoTooltipStyle.top, left: infoTooltipStyle.left, visibility: "visible" }
                    : { top: 0, left: 0, visibility: "hidden" }
                }
              >
                Le premier total suppose que les écrans usagés dépareillés d'une agence peuvent être appairés
                avec ceux d'une autre.
                <br />
                Le deuxième calcule chaque agence indépendamment, pour le cas où vous n'apportez pas d'écrans
                d'une agence à l'autre.
                <br />
                <b>Les écrans autres que la marque IIYAMA ne sonts pas comptés pour la mutualisation,
                  et sont considérés comme nécéssitant deux écrans neufs pour chaque écran usagé récupéré.
                </b>
                <br />
                Les agences marquées comme visitées ne sont plus comptées dans ces totaux.
                <br />
                Certains écrans connus comme étant en stock (non installés) sont exclus des écrans neufs à
                préparer. S'ils peuvent former une paire avec un écran usagé dépareillé d'une autre agence (ou
                entre eux), ils ne comptent plus non plus comme surplus — même s'ils restent à récupérer sur
                place.
                <br />
                Les écrans connus comme étant HS (hors service) ne comptent jamais comme surplus ni ne peuvent
                former de paire : ils apparaissent toujours intégralement dans la liste "à récupérer",
                séparément du surplus. Par défaut ils sont aussi exclus des écrans neufs à préparer — mais un
                écran HS peut être marqué individuellement (dans lib/screen-math.ts) comme "à remplacer" : il
                reste exclu du surplus et de la mutualisation comme n'importe quel écran HS, mais ajoute alors sa
                propre paire d'écrans neufs au total, comme n'importe quel écran usagé non redéployable.
              </span>
            ) : null}
          </p>
        ) : null}
        {hqStockScreens !== undefined ? (
          <p className="hqStockRow">
            <span className="hqStockText">
              {usefulHqStock.length > 0 ? (
                <>
                  Écran{usefulHqStock.length > 1 ? "s" : ""} en stock au siège à apporter (complète
                  {usefulHqStock.length > 1 ? "nt" : ""} une paire sur ce trajet) :{" "}
                  {usefulHqStock.map((screen, index) => (
                    <span key={`${screen.brand}-${screen.model}`}>
                      <strong>
                        {screen.brand} {screen.model}
                      </strong>
                      {index < usefulHqStock.length - 1 ? ", " : ""}
                    </span>
                  ))}
                  {" — "}
                  <strong>{hqStockNewScreensSavings}</strong> écran{hqStockNewScreensSavings > 1 ? "s" : ""} neuf
                  {hqStockNewScreensSavings > 1 ? "s" : ""} économisé{hqStockNewScreensSavings > 1 ? "s" : ""}.
                </>
              ) : hqStockScreens.length > 0 ? (
                "Des écrans sont en stock au siège, mais aucun ne complète de paire sur ce trajet pour le moment."
              ) : (
                "Aucun écran en stock au siège pour le moment."
              )}
            </span>
          </p>
        ) : null}
        {agencyCommentsTally.length > 0 ? (
          <>
            <h3>Informations complémentaires</h3>
            <ul className="screenTallyList agencyCommentsList">
              {agencyCommentsTally.map((agency) => (
                <li key={agency.id}>
                  <strong>{agency.name}</strong>
                  {" — "}
                  {agency.comment}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {agencyNewScreensTally.length > 0 ? (
          <>
            <h3>Par agence</h3>
            <ul className="screenTallyList">
              {agencyNewScreensTally.map((agency) => (
                <li key={agency.id}>
                  {agency.name}
                  {" — "}
                  {agency.newScreens > 0 ? (
                    <>
                      <strong>{agency.newScreens}</strong> écran{agency.newScreens > 1 ? "s" : ""} neuf
                      {agency.newScreens > 1 ? "s" : ""} nécessaire{agency.newScreens > 1 ? "s" : ""}
                    </>
                  ) : (
                    "aucun écran neuf nécessaire"
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {leftoverScreensTally.length > 0 ? (
          <>
            <h3>Écrans à récupérer par modèle</h3>
            <ul className="screenTallyList">
              {leftoverScreensTally.map((item) => (
                <li key={`${item.brand}-${item.model}-leftover`}>
                  {item.brand} {item.model}
                  {item.leftover > 0 ? (
                    <>
                      {" — "}
                      <strong>{item.leftover}</strong> écran{item.leftover > 1 ? "s" : ""} en surplus
                    </>
                  ) : null}
                  {item.hsCount > 0 ? (
                    <>
                      {item.leftover > 0 ? " · " : " — "}
                      <strong>{item.hsCount}</strong> <span className="hsBadge">HS</span>
                      {item.hsNeedingReplacementCount > 0 ? (
                        <span className="hsBadge hsBadgeReplace">
                          {item.hsNeedingReplacementCount === item.hsCount
                            ? "à remplacer"
                            : `${item.hsNeedingReplacementCount} à remplacer`}
                        </span>
                      ) : null}
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>
    </div>
  );
}
