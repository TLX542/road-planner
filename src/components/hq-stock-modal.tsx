"use client";

type HqStockModalProps = {
  screens: { brand: string; model: string }[] | undefined;
  removingKey: string | null;
  brandDraft: string;
  onBrandDraftChange: (value: string) => void;
  modelDraft: string;
  onModelDraftChange: (value: string) => void;
  saving: boolean;
  error: string;
  onRemove: (brand: string, model: string) => void;
  onAdd: () => void;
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
              Plusieurs modèles différents peuvent être en stock en même temps (par ex. un B5 et un B6), mais
              au plus un exemplaire de chaque modèle.
            </p>
          </div>
          <button type="button" className="commentModalClose" aria-label="Fermer" onClick={onClose}>
            ✕
          </button>
        </div>

        {screens && screens.length > 0 ? (
          <ul className="hqStockList">
            {screens.map((screen) => {
              const key = `${screen.brand}|${screen.model}`;
              const removing = removingKey === key;
              return (
                <li key={key} className="hqStockListItem">
                  <span>
                    {screen.brand} {screen.model}
                  </span>
                  <button
                    type="button"
                    className="hqStockListRemove"
                    onClick={() => onRemove(screen.brand, screen.model)}
                    disabled={removing || removingKey !== null}
                    aria-label={`Retirer ${screen.brand} ${screen.model} du stock`}
                  >
                    {removing ? "Suppression…" : "Retirer"}
                  </button>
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
          placeholder="Marque (ex : IIYAMA)"
          value={brandDraft}
          onChange={(event) => onBrandDraftChange(event.target.value)}
          disabled={saving}
          autoFocus
        />

        <label htmlFor="hqStockModel">Modèle</label>
        <input
          id="hqStockModel"
          placeholder="Modèle"
          value={modelDraft}
          onChange={(event) => onModelDraftChange(event.target.value)}
          disabled={saving}
        />

        {error ? <p className="error">{error}</p> : null}

        <div className="commentModalActions">
          <button type="button" onClick={onClose} disabled={saving}>
            Fermer
          </button>
          <button type="button" className="commentModalSave" onClick={onAdd} disabled={saving}>
            {saving ? "Ajout…" : "Ajouter au stock"}
          </button>
        </div>
      </div>
    </div>
  );
}
