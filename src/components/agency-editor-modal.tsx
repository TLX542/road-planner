"use client";

import { AddressAutocomplete } from "@/components/address-autocomplete";
import type { AgencyEditorScreenRow } from "@/lib/trip-planner-types";

type AgencyEditorModalProps = {
  isNew: boolean;
  name: string;
  onNameChange: (value: string) => void;
  address: string;
  onAddressChange: (value: string) => void;
  screens: AgencyEditorScreenRow[];
  onAddScreenRow: () => void;
  onUpdateScreenRow: (index: number, field: "brand" | "model" | "count", value: string) => void;
  onRemoveScreenRow: (index: number) => void;
  error: string;
  saving: boolean;
  deleting: boolean;
  onDelete: () => void;
  onClose: () => void;
  onSave: () => void;
};

// Add/edit form for a single agency, opened from the "+ Ajouter une agence"
// header button or from an agency marker click (in "edit" click mode) — see
// openAgencyEditor / saveAgencyEditor / deleteAgencyEditor in page.tsx.
export function AgencyEditorModal({
  isNew,
  name,
  onNameChange,
  address,
  onAddressChange,
  screens,
  onAddScreenRow,
  onUpdateScreenRow,
  onRemoveScreenRow,
  error,
  saving,
  deleting,
  onDelete,
  onClose,
  onSave,
}: AgencyEditorModalProps) {
  const busy = saving || deleting;

  return (
    <div className="commentModalBackdrop" onClick={onClose}>
      <div
        className="commentModal agencyEditorModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="agencyEditorModalTitle"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="commentModalHeader">
          <div>
            <h2 id="agencyEditorModalTitle">{isNew ? "Ajouter une agence" : "Modifier l'agence"}</h2>
          </div>
          <button type="button" className="commentModalClose" aria-label="Fermer" onClick={onClose}>
            ✕
          </button>
        </div>

        <label htmlFor="agencyEditorName">Nom de l'agence</label>
        <input
          id="agencyEditorName"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          disabled={busy}
        />

        <label htmlFor="agencyEditorAddress">Adresse</label>
        <AddressAutocomplete
          id="agencyEditorAddress"
          value={address}
          onChange={onAddressChange}
          placeholder="Adresse de l'agence"
          disabled={busy}
        />

        <div className="agencyEditorScreensHeading">
          <span>Écrans</span>
          <button type="button" onClick={onAddScreenRow} disabled={busy}>
            + Ajouter un écran
          </button>
        </div>

        {screens.map((screen, index) => (
          <div className="agencyEditorScreenRow" key={`agency-editor-screen-${index}`}>
            <input
              aria-label={`Marque de l'écran ${index + 1}`}
              placeholder="Marque (ex : IIYAMA)"
              value={screen.brand}
              onChange={(event) => onUpdateScreenRow(index, "brand", event.target.value)}
              disabled={busy}
            />
            <input
              aria-label={`Modèle de l'écran ${index + 1}`}
              placeholder="Modèle"
              value={screen.model}
              onChange={(event) => onUpdateScreenRow(index, "model", event.target.value)}
              disabled={busy}
            />
            <input
              aria-label={`Quantité de l'écran ${index + 1}`}
              placeholder="Qté"
              type="number"
              min={1}
              value={screen.count}
              onChange={(event) => onUpdateScreenRow(index, "count", event.target.value)}
              disabled={busy}
            />
            <button type="button" onClick={() => onRemoveScreenRow(index)} disabled={busy}>
              Supprimer
            </button>
          </div>
        ))}

        {error ? <p className="error">{error}</p> : null}

        <div className="commentModalActions">
          {!isNew ? (
            <button type="button" className="agencyEditorDelete" onClick={onDelete} disabled={busy}>
              {deleting ? "Suppression…" : "Supprimer l'agence"}
            </button>
          ) : null}
          <button type="button" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="commentModalSave" onClick={onSave} disabled={busy}>
            {saving ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </div>
    </div>
  );
}
