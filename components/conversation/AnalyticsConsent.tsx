"use client";

import { useState } from "react";

export function AnalyticsConsent({ enabled, onChange }: { enabled: boolean; onChange: (value: boolean) => Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [retryRemoval, setRetryRemoval] = useState(false);

  async function change() {
    const next = !enabled && !retryRemoval;
    setBusy(true);
    const saved = await onChange(next);
    setBusy(false);
    setRetryRemoval(!next && !saved);
    setNotice(saved
      ? next ? "Analytics enabled." : "Analytics stopped and saved activity for this browser removed."
      : next ? "Analytics is unavailable." : "Tracking stopped in this browser. Server removal could not be confirmed.");
  }

  return <details>
    <summary>Analytics preferences</summary>
    <p>Optional usage data helps us understand booking steps and improve suggestions. Messages, guest details and payments are excluded. Turning analytics off removes saved activity for this browser.</p>
    <button className="link-btn" type="button" disabled={busy} onClick={() => void change()}>
      {retryRemoval ? "Retry removing saved activity" : enabled ? "Turn off analytics" : "Allow analytics"}
    </button>
    <p role="status">{notice}</p>
  </details>;
}
