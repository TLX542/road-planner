"use client";

import type { AgencyMarker } from "@/components/trip-map";

type AgencyCommentModalProps = {
  agency: AgencyMarker;
  commentDraft: string;
  onCommentDraftChange: (value: string) => void;
  commentSaving: boolean;
  commentSaveError: string;
  onClose: () => void;
  onSave: () => void;
};

// Freeform note editor opened from an agency marker click (in "comment"
// click mode) — see openCommentEditor / saveAgencyComment in page.tsx.
export function AgencyCommentModal({
  agency,
  commentDraft,
  onCommentDraftChange,
  commentSaving,
  commentSaveError,
  onClose,
  onSave,
}: AgencyCommentModalProps) {
  return (
    <div className="commentModalBackdrop" onClick={onClose}>
      <div
        className="commentModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="commentModalTitle"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="commentModalHeader">
          <div>
            <h2 id="commentModalTitle">{agency.name}</h2>
            <p className="commentModalAddress">{agency.address}</p>
          </div>
          <button type="button" className="commentModalClose" aria-label="Fermer" onClick={onClose}>
            ✕
          </button>
        </div>

        <textarea
          className="commentModalTextarea"
          value={commentDraft}
          onChange={(event) => onCommentDraftChange(event.target.value)}
          placeholder="Ajoutez des infos ou un commentaire pour cette agence…"
          rows={5}
          autoFocus
          disabled={commentSaving}
        />

        {commentSaveError ? <p className="error">{commentSaveError}</p> : null}

        <div className="commentModalActions">
          <button type="button" onClick={onClose} disabled={commentSaving}>
            Annuler
          </button>
          <button type="button" className="commentModalSave" onClick={onSave} disabled={commentSaving}>
            {commentSaving ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </div>
    </div>
  );
}
