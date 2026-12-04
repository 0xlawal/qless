"use client";

import { useActionState, useState, useTransition } from "react";
import { inviteMember, removeMember, type ActionResult } from "./team-actions";

export interface TeamMember {
  userId: string;
  email: string | null;
  name: string | null;
  role: "owner" | "manager" | "staff";
  isSelf: boolean;
  isBusinessOwner: boolean;
}

export function InviteForm({
  businessId,
  viewerRole,
}: {
  businessId: string;
  viewerRole: string;
}) {
  const [state, action, pending] = useActionState(
    inviteMember.bind(null, businessId),
    {} as ActionResult,
  );
  return (
    <form action={action} className="mt-4 space-y-3">
      <div>
        <label htmlFor="invite-email" className="text-sm font-medium">
          Teammate&apos;s signup email
        </label>
        <input
          id="invite-email"
          name="email"
          type="email"
          required
          placeholder="staff@example.com"
          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
        />
        <p className="mt-1 text-xs text-ink-muted">
          They must already have a Qless account (same email they signed up
          with).
        </p>
      </div>
      <div>
        <label htmlFor="invite-role" className="text-sm font-medium">
          Role
        </label>
        <select
          id="invite-role"
          name="role"
          defaultValue="staff"
          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
        >
          <option value="staff">Staff — run the queue</option>
          {viewerRole === "owner" && (
            <option value="manager">
              Manager — staff powers + services & team
            </option>
          )}
        </select>
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p role="status" className="text-sm text-success">
          Teammate added.
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-[var(--color-base)] hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Adding…" : "Add teammate"}
      </button>
    </form>
  );
}

export function MemberList({
  businessId,
  members,
}: {
  businessId: string;
  members: TeamMember[];
}) {
  const [, start] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <ul className="mt-4 space-y-3">
      {members.map((m) => (
        <li
          key={m.userId}
          className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4"
        >
          <div className="min-w-0">
            <p className="truncate font-medium">
              {m.name ?? m.email ?? "Teammate"}
              {m.isSelf && (
                <span className="ml-2 text-xs font-normal text-ink-muted">
                  (you)
                </span>
              )}
            </p>
            {m.email && (
              <p className="truncate text-xs text-ink-muted">{m.email}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-full bg-base px-2.5 py-1 text-xs font-semibold capitalize text-ink">
              {m.role}
            </span>
            {!m.isSelf && !m.isBusinessOwner && (
              <button
                onClick={() => {
                  if (confirm("Remove this teammate?"))
                    start(async () => {
                      setNotice(null);
                      const res = await removeMember(businessId, m.userId);
                      if (res.error) setNotice(res.error);
                    });
                }}
                className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:border-danger hover:text-danger"
              >
                Remove
              </button>
            )}
          </div>
        </li>
      ))}
      {notice && (
        <p role="alert" className="text-sm text-danger">
          {notice}
        </p>
      )}
    </ul>
  );
}
