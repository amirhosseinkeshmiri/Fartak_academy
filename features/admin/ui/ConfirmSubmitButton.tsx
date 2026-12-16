"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<typeof Button>, "type" | "disabled" | "onClick"> & {
  confirmation: string;
  pendingLabel?: string;
};

export function ConfirmSubmitButton({
  confirmation,
  pendingLabel = "در حال انجام...",
  children,
  ...buttonProps
}: Props) {
  const { pending } = useFormStatus();

  return (
    <Button
      {...buttonProps}
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      onClick={(event) => {
        if (!window.confirm(confirmation)) event.preventDefault();
      }}
    >
      {pending ? pendingLabel : children}
    </Button>
  );
}
