import { Bookmark, Check, Plus } from "lucide-react";
import type { Campaign } from "../lib/campaign";
import { useAccount } from "./Account";

/** Bookmark on a card (sits above the card's cover link). */
export function CardSave({ deal }: { deal: Campaign }) {
  const { isSaved, toggleSaved } = useAccount();
  const on = isSaved(deal.id);
  return (
    <button type="button" className="save-btn" aria-pressed={on} aria-label={on ? `${deal.title}: yaddaşdan çıxarın` : `${deal.title}: yadda saxlayın`} onClick={() => toggleSaved(deal.id)}>
      <Bookmark aria-hidden="true" />
    </button>
  );
}

export function SaveButton({ deal }: { deal: Campaign }) {
  const { isSaved, toggleSaved } = useAccount();
  const on = isSaved(deal.id);
  return (
    <button type="button" className={on ? "btn btn-dark" : "btn btn-ghost"} aria-pressed={on} onClick={() => toggleSaved(deal.id)}>
      <Bookmark aria-hidden="true" fill={on ? "currentColor" : "none"} />
      {on ? "Yadda saxlanılıb" : "Yadda saxla"}
    </button>
  );
}

export function FollowButton({ storeSlug, storeName, onDark }: { storeSlug: string; storeName: string; onDark?: boolean }) {
  const { isFollowing, toggleFollow } = useAccount();
  const on = isFollowing(storeSlug);
  const cls = on ? "btn btn-soft" : onDark ? "btn btn-primary" : "btn btn-dark";
  return (
    <button type="button" className={cls} aria-pressed={on} aria-label={on ? `${storeName}: izləməni dayandırın` : `${storeName}: izləyin`} onClick={() => toggleFollow(storeSlug)}>
      {on ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
      {on ? "İzlənilir" : "İzlə"}
    </button>
  );
}
