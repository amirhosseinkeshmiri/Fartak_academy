"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

type Props = {
  courseId: string;
  defaultValues?: { title: string; description: string };
  action: (formData: FormData) => Promise<void>;
  cancelHref: string;
  heading: string;
  submitLabel: string;
};

export function ChapterForm({
  courseId,
  defaultValues,
  action,
  cancelHref,
  heading,
  submitLabel,
}: Props) {
  const [isPending, setIsPending] = useState(false);
  const [saveError, setSaveError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    const fd = new FormData(e.currentTarget);
    fd.set("course_id", courseId);
    setIsPending(true);
    setSaveError("");
    try {
      await action(fd);
    } catch {
      setSaveError("ذخیره فصل انجام نشد. دوباره تلاش کنید.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <h1 className="text-2xl font-bold">{heading}</h1>
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 border rounded-xl p-6"
      >
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">
            عنوان فصل <span className="text-red-500">*</span>
          </label>
          <input
            name="title"
            type="text"
            required
            defaultValue={defaultValues?.title}
            className="border rounded-lg px-3 py-2 bg-background text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">توضیحات</label>
          <textarea
            name="description"
            rows={4}
            defaultValue={defaultValues?.description}
            className="border rounded-lg px-3 py-2 bg-background text-sm resize-none"
          />
        </div>
        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        )}
        <div className="flex gap-3 mt-2">
          <Button type="submit" disabled={isPending}>
            {isPending ? "در حال ذخیره..." : submitLabel}
          </Button>
          <a href={cancelHref}>
            <Button type="button" variant="outline">
              انصراف
            </Button>
          </a>
        </div>
      </form>
    </div>
  );
}
