"use client";

import { useActionState } from "react";
import { createBusiness, type ActionResult } from "./actions";

const initialState: ActionResult = {};

export function CreateBusinessForm() {
  const [state, action, pending] = useActionState(createBusiness, initialState);

  return (
    <form action={action} className="mt-4 space-y-4">
      <div>
        <label htmlFor="biz-name" className="text-sm font-medium">
          Business name
        </label>
        <input
          id="biz-name"
          name="name"
          required
          maxLength={120}
          placeholder="Sharp Cuts Barbershop"
          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
        />
      </div>
      <div>
        <label htmlFor="biz-category" className="text-sm font-medium">
          Category{" "}
          <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <input
          id="biz-category"
          name="category"
          maxLength={80}
          placeholder="Barbershop"
          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
        />
      </div>
      <div>
        <label htmlFor="biz-desc" className="text-sm font-medium">
          Description{" "}
          <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <textarea
          id="biz-desc"
          name="description"
          rows={3}
          maxLength={500}
          placeholder="Walk-ins welcome. Average wait 20–30 min at peak."
          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
        />
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Creating…" : "Create business"}
      </button>
    </form>
  );
}
