"use client";

import { Suspense, use } from "react";
import { Thread } from "@/features/message/components/Thread";

export default function MessageThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <div data-chat-thread className="flex h-full min-h-0 min-w-0 flex-1 overflow-hidden">
      <Suspense>
        <Thread key={id} id={id} />
      </Suspense>
    </div>
  );
}
