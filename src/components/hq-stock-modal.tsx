"use client";

import { useEffect, useState } from "react";

type HqStockModalProps = {
  screens: { brand: string; model: string; count: number }[] | undefined;
  removingKey: string | null;
  brandDraft: string;
  onBrandDraftChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  modelDraft: string;
  onModelDraftChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  saving: boolean;
  error: string;
  onRemove: (brand: string, model: string) => void;
  onAdd: (brand: string, model: string) => void;
  onClose: () => void;
};

// Editor for the spare screens currently sitting in stock at HQ — see
// openHqStockEditor / addHqStockEntry / removeHqStockEntry in page.tsx.
export function HqStockModal({
  screens,
  removingKey,
  brandDraft,
  onBrandDraftChange,
  modelDraft,
  onModelDraftChange,
  saving,
  error,
  onRemove,
  onAdd,
  onClose,
}: HqStockModalProps) {
  return (
    <div className="commentModalBackdrop" onClick={onClose}>
      <div
        className="commentModal hqStockModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hqStockModalTitle"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="commentModalHeader">
          <div>
            <h2 id="hqStockModalTitle">Écrans en stock au siège</h2>
            <p className="commentModalAddress">
              Plusieurs modèles différents peuvent être en stock en même temps (par ex. un B5 et un B6), et
              plusieurs exemplaires du même modèle peuvent également être en stock.
            </p>
          </div>
          <button type="button" className="commentModalClose" aria-label="Fermer" onClick={onClose}>
            ✕
          </button>
        </div>

        {screens && screens.length > 0 ? (
          <ul className="hqStockList">
            {[...new Map(
              screens.map(s => [`${s.brand}|${s.model}`, s])
            ).values()].map((screen) => {
              const key = `${screen.brand}|${screen.model}`;
              const removing = removingKey === key;
              return (
                <li key={key} className="hqStockListItem">
                  <span className="hqStockLabel">
                    {screen.brand} {screen.model}
                  </span>
                  <div className="hqStockControls">
                    <button
                      type="button"
                      onClick={() => onRemove(screen.brand, screen.model)}
                      disabled={saving || removing}
                      className="hqStockBtn hqStockRemoveBtn"
                    >
                      −
                    </button>
                    <span className="hqStockCount">{screen.count}</span>
                    <button
                      type="button"
                      onClick={() => onAdd(screen.brand, screen.model)}
                      disabled={saving || removing}
                      className="hqStockBtn hqStockAddBtn"
                    >
                      +
                    </button>
                  </div>
                  {removing && (
                    <div className="hqStockRemoving">Suppression…</div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="hqStockEmpty">Aucun écran en stock au siège pour le moment.</p>
        )}

        <label htmlFor="hqStockBrand">Marque</label>
        <input
          id="hqStockBrand"
          placeholder="Marque"
          value={brandDraft}
          onChange={onBrandDraftChange}
          disabled={saving}
        />

        <label htmlFor="hqStockModel">Modèle</label>
        <input
          id="hqStockModel"
          placeholder="Modèle"
          value={modelDraft}
          onChange={onModelDraftChange}
          disabled={saving}
        />

        {error ? <p className="error">{error}</p> : null}

        <div className="commentModalActions">
          <button type="button" onClick={onClose} disabled={saving}>
            Fermer
          </button>
          <button type="button" className="commentModalSave" onClick={() => onAdd(brandDraft, modelDraft)} disabled={saving}>
            {saving ? "Ajout…" : "Ajouter au stock"}
          </button>
        </div>
      </div>
    </div>
  );
}