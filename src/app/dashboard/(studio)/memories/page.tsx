import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { CheckIcon, TrashIcon } from "@/components/Icons";
import { ActionButton } from "@/components/studio/ActionButton";
import { DownloadAll, DownloadPrint } from "@/components/studio/MemoryDownloads";
import { ReviewPrint } from "@/components/studio/ReviewPrint";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { tidyUp } from "@/lib/maintenance";
import { listForReview, memoryCounts, type ReviewStatus } from "@/lib/memory-store";
import { approveMemory, rejectMemory, removeMemory } from "../../actions";

export const metadata: Metadata = { title: "Memories" };

type Props = { searchParams: Promise<{ show?: string }> };

const TABS: { id: ReviewStatus; label: string; empty: string }[] = [
  { id: "pending", label: "Waiting", empty: "Nothing is waiting. New prints from the memory page land here first." },
  { id: "approved", label: "On the wall", empty: "No prints are on the wall yet. Approve one and it appears there." },
  { id: "rejected", label: "Rejected", empty: "Nothing rejected. Rejected prints stay private and are deleted after 30 days." },
];

const PILL: Record<ReviewStatus, { tone: string; text: string }> = {
  pending: { tone: "draft", text: "Waiting" },
  approved: { tone: "live", text: "On the wall" },
  rejected: { tone: "draft", text: "Rejected" },
};

export default async function MemoriesPage({ searchParams }: Props) {
  await requireAdmin();
  const { show } = await searchParams;
  const tab = TABS.find((t) => t.id === show) ?? TABS[0];
  const [counts, memories] = await Promise.all([memoryCounts(), listForReview(tab.id)]);
  after(tidyUp);

  return (
    <>
      <header className="studio-head">
        <p className="garden-head__eyebrow">the memory wall</p>
        <h1 className="studio-head__title">
          Visitors&apos; <em>memories</em>
        </h1>
        <p className="studio-head__lede">
          {counts.pending} waiting · {counts.approved} on the wall
        </p>
      </header>

      <p className="studio-note">
        Prints people pin on the memory page wait here until you approve them. Until then their photos are private: only you can see
        them, here.
      </p>

      <div className="review-bar">
        <nav className="studio-tabs" aria-label="Memories">
          {TABS.map((t) => (
            <Link key={t.id} href={`/dashboard/memories?show=${t.id}`} className="studio-tab" aria-current={t.id === tab.id ? "page" : undefined}>
              {t.label}
              <span className="studio-tab__count">{counts[t.id]}</span>
            </Link>
          ))}
        </nav>
        {memories.length > 0 && <DownloadAll memories={memories} tab={tab.label} />}
      </div>

      {memories.length ? (
        <ul className="review-grid">
          {memories.map((m) => (
            <li key={m.id} className="review glass glass--strong">
              <ReviewPrint memory={m} />
              <div className="review__body">
                <p className="studio-row__meta">
                  <span className="studio-pill" data-tone={PILL[m.status].tone}>
                    {PILL[m.status].text}
                  </span>
                  <span>
                    sent <time dateTime={m.submittedAt}>{formatDate(m.submittedAt)}</time>
                  </span>
                </p>
                <p className="review__words">{m.words ? `“${m.words}”` : "No words on this one."}</p>
                <p className="review__name">{m.name ? `— ${m.name}` : "unsigned"}</p>
              </div>
              <div className="review__actions">
                {m.status !== "approved" && (
                  <form action={approveMemory.bind(null, m.id)}>
                    <ActionButton className="chip-button chip-button--go">
                      <CheckIcon size={15} /> Approve
                    </ActionButton>
                  </form>
                )}
                {m.status === "pending" && (
                  <form action={rejectMemory.bind(null, m.id)}>
                    <ActionButton className="chip-button">Reject</ActionButton>
                  </form>
                )}
                <DownloadPrint memory={m} />
                <form action={removeMemory.bind(null, m.id)}>
                  <ActionButton
                    className="chip-button chip-button--danger"
                    confirm={m.status === "approved" ? "Take this print off the wall and delete it? This can't be undone." : "Delete this print and its photo? This can't be undone."}
                  >
                    <TrashIcon size={15} /> {m.status === "approved" ? "Remove" : "Delete"}
                  </ActionButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="studio-empty glass glass--strong">
          <p className="garden-head__eyebrow">all quiet</p>
          <h2 className="studio-empty__title">{tab.label}</h2>
          <p>{tab.empty}</p>
        </div>
      )}
    </>
  );
}
