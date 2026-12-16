"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Send, Paperclip, X, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChatMessage } from "@/data-layer/lms/chat/getChatMessages";

type Props = {
  sessionId: string;
  currentUserId: string;
  currentUserName: string;
  initialMessages: ChatMessage[];
  readOnly?: boolean;
  readOnlyMessage?: string;
};

export function ChatInterface({
  sessionId,
  currentUserId,
  currentUserName,
  initialMessages,
  readOnly = false,
  readOnlyMessage = "این گفت‌وگو به پایان رسیده است.",
}: Props) {
  const [messages, setMessages]   = useState<ChatMessage[]>(initialMessages);
  const [text, setText]           = useState("");
  const [sending, setSending]     = useState(false);
  const [fileUpload, setFileUpload] = useState<File | null>(null);
  const [error, setError]         = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef   = useRef<HTMLInputElement>(null);
  const latestAt  = useRef<string | null>(
    initialMessages.at(-1)?.created_at ?? null
  );
  const pollingAllowed = useRef(true);

  function responseError(body: unknown, fallback: string): string {
    if (
      typeof body === "object" &&
      body !== null &&
      "error" in body
    ) {
      const apiError = body.error;
      if (typeof apiError === "string") return apiError;
      if (
        typeof apiError === "object" &&
        apiError !== null &&
        "message" in apiError &&
        typeof apiError.message === "string"
      ) {
        return apiError.message;
      }
    }
    return fallback;
  }

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  // Poll for new messages every 3 seconds
  useEffect(() => {
    const poll = async () => {
      if (document.visibilityState !== "visible" || !pollingAllowed.current) return;
      const qs = latestAt.current ? `?since=${encodeURIComponent(latestAt.current)}` : "";
      try {
        const r = await fetch(`/api/lms/chat/sessions/${sessionId}/messages${qs}`);
        if (r.status === 401 || r.status === 403 || r.status === 404) {
          pollingAllowed.current = false;
          return;
        }
        if (!r.ok) return;
        const { messages: newMsgs }: { messages: ChatMessage[] } = await r.json();
        if (newMsgs.length > 0) {
          setMessages((prev) => [...prev, ...newMsgs]);
          latestAt.current = newMsgs.at(-1)!.created_at;
        }
      } catch {
        // network hiccup — next tick will retry
      }
    };
    const interval = setInterval(poll, 3000);
    return () => clearInterval(interval);
  }, [sessionId]);

  async function handleSend() {
    if ((!text.trim() && !fileUpload) || sending) return;
    setSending(true);
    setError(null);

    try {
      let fileUrl: string | null = null;
      let fileName: string | null = null;

      if (fileUpload) {
        const fd = new FormData();
        fd.append("file", fileUpload);
        const up = await fetch(`/api/lms/chat/sessions/${sessionId}/files`, { method: "POST", body: fd });
        if (!up.ok) {
          const j: unknown = await up.json();
          throw new Error(responseError(j, "خطا در آپلود فایل"));
        }
        const j: { url: string; fileName: string } = await up.json();
        fileUrl  = j.url;
        fileName = j.fileName;
      }

      const body = { content: text.trim() || null, fileUrl, fileName };
      const r = await fetch(`/api/lms/chat/sessions/${sessionId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const j: unknown = await r.json();
        throw new Error(responseError(j, "خطا در ارسال"));
      }

      // Optimistic add
      const optimistic: ChatMessage = {
        id: crypto.randomUUID(),
        session_id: sessionId,
        sender_id: currentUserId,
        sender_name: currentUserName,
        content: text.trim() || null,
        file_url: fileUrl,
        file_name: fileName,
        is_read: false,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimistic]);
      latestAt.current = optimistic.created_at;
      setText("");
      setFileUpload(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "خطا");
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Message list */}
      <div
        className="flex-1 overflow-y-auto px-4 py-4 space-y-3 min-h-0"
        role="log"
        aria-label="پیام‌های گفت‌وگو"
      >
        {messages.length === 0 && (
          <p className="text-center text-sm text-muted-foreground mt-10">
            هنوز پیامی ارسال نشده
          </p>
        )}
        {messages.map((m) => {
          const isMe = m.sender_id === currentUserId;
          return (
            <article key={m.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] ${isMe ? "items-end" : "items-start"} flex flex-col gap-1`}>
                {!isMe && (
                  <span className="text-xs text-muted-foreground px-1">{m.sender_name}</span>
                )}
                <div
                  className={`rounded-2xl px-4 py-2.5 text-sm break-words ${
                    isMe
                      ? "bg-primary text-primary-foreground rounded-br-sm"
                      : "bg-muted rounded-bl-sm"
                  }`}
                >
                  {m.content && <p className="whitespace-pre-wrap">{m.content}</p>}
                  {m.file_url && (
                    <a
                      href={m.file_url}
                      download={m.file_name ?? true}
                      className="flex items-center gap-2 mt-1 underline opacity-90 hover:opacity-100 text-xs"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      {m.file_name ?? "دانلود فایل"}
                    </a>
                  )}
                </div>
                <span className="text-xs text-muted-foreground px-1">
                  {new Date(m.created_at).toLocaleTimeString("fa-IR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            </article>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Error */}
      {error && (
        <p role="alert" className="text-xs text-destructive px-4 py-1">{error}</p>
      )}

      {readOnly && (
        <p className="border-t bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          {readOnlyMessage}
        </p>
      )}

      {/* File preview */}
      {!readOnly && fileUpload && (
        <div className="flex items-center gap-2 mx-4 mb-2 text-sm border rounded-lg px-3 py-2 bg-muted/50">
          <Paperclip className="w-4 h-4 text-muted-foreground shrink-0" />
          <span className="flex-1 truncate">{fileUpload.name}</span>
          <button onClick={() => setFileUpload(null)} type="button">
            <X className="w-4 h-4 text-muted-foreground hover:text-foreground" />
          </button>
        </div>
      )}

      {/* Input bar */}
      {!readOnly && <div className="border-t px-4 py-3 flex items-end gap-2">
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => setFileUpload(e.target.files?.[0] ?? null)}
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.jpg,.jpeg,.png,.gif,.webp"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
          title="پیوست فایل"
        >
          <Paperclip className="w-5 h-5" />
        </button>
        <textarea
          aria-label="متن پیام"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="پیام بنویسید... (Enter برای ارسال، Shift+Enter برای خط جدید)"
          rows={1}
          className="flex-1 resize-none bg-muted/50 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 min-h-[42px] max-h-40"
          style={{ height: "auto" }}
          onInput={(e) => {
            const el = e.currentTarget;
            el.style.height = "auto";
            el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
          }}
        />
        <Button
          aria-label="ارسال پیام"
          onClick={handleSend}
          disabled={sending || (!text.trim() && !fileUpload)}
          size="icon"
          className="shrink-0"
        >
          <Send className="w-4 h-4" />
        </Button>
      </div>}
    </div>
  );
}
