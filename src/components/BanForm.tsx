"use client";

import { useState } from "react";
import { DURATION_UNITS, banUntil, type DurationUnit } from "@/lib/perms";

type BanFormProps = {
  busy?: boolean;
  label: string;
  onSubmit: (reason: string, until: string | null) => void;
};

/** Razón + duración (permanente, segundos, minutos, horas, días, meses, años). */
export function BanForm({ busy, label, onSubmit }: BanFormProps) {
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("1");
  const [unit, setUnit] = useState<DurationUnit>("permanent");

  const submit = () => {
    const n = Number(amount);
    if (unit !== "permanent" && (!Number.isFinite(n) || n < 1)) return;
    onSubmit(reason.trim(), banUntil(n, unit));
  };

  return (
    <div className="ban-form">
      <input placeholder="Razón del baneo (la verá la persona)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
      <div className="inline-form">
        {unit !== "permanent" && (
          <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ maxWidth: 110, minWidth: 80 }} />
        )}
        <select value={unit} onChange={(e) => setUnit(e.target.value as DurationUnit)}>
          {DURATION_UNITS.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
        <button type="button" className="danger-btn" disabled={busy} onClick={submit}>{label}</button>
      </div>
    </div>
  );
}
