"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<typeof Button>, "type" | "disabled"> & {
  pendingLabel: string;
};

export function AdminSubmitButton({
  pendingLabel,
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
    >
      {pending ? pendingLabel : children}
    </Button>
  );
}
