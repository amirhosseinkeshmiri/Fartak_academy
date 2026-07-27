"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { AdminMutationResult } from "@/lib/adminMutation";
import { AdminAlert } from "@/features/admin/ui/AdminPage";
import { ConfirmSubmitButton } from "@/features/admin/ui/ConfirmSubmitButton";
import type { ComponentProps } from "react";

const INITIAL_STATE: AdminMutationResult = {
  success: true,
  code: "IDLE",
  message: "",
};

type Props = {
  action: (
    previousState: AdminMutationResult,
    formData: FormData,
  ) => Promise<AdminMutationResult>;
  confirmation: string;
  pendingLabel?: string;
  children: React.ReactNode;
  buttonProps?: Omit<
    ComponentProps<typeof ConfirmSubmitButton>,
    "confirmation" | "pendingLabel" | "children"
  >;
  successHref?: string;
};

export function ConfirmMutationForm({
  action,
  confirmation,
  pendingLabel,
  children,
  buttonProps,
  successHref,
}: Props) {
  const [state, formAction] = useActionState(action, INITIAL_STATE);
  const router = useRouter();
  const hasResult = state.code !== "IDLE";
  useEffect(() => {
    if (state.success && state.code !== "IDLE" && successHref) {
      router.push(successHref);
      router.refresh();
    }
  }, [router, state, successHref]);

  return (
    <div className="flex flex-col items-start gap-2">
      <form action={formAction}>
        <ConfirmSubmitButton
          {...buttonProps}
          confirmation={confirmation}
          pendingLabel={pendingLabel}
        >
          {children}
        </ConfirmSubmitButton>
      </form>
      {hasResult && (
        <div aria-live="polite">
          <AdminAlert tone={state.success ? "success" : "error"}>
            {state.message}
          </AdminAlert>
        </div>
      )}
    </div>
  );
}
