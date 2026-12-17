"use client";

import { DEFAULT_ADMIN_PERMS, PERMISSIONS, type PermKey, type Perms } from "@/lib/perms";

type Props = { value: Perms; onChange: (next: Perms) => void };

export function PermToggles({ value, onChange }: Props) {
  const groups = Array.from(new Set(PERMISSIONS.map((item) => item.group)));
  const set = (key: PermKey, on: boolean) => onChange({ ...value, [key]: on });
  const all = () => onChange(Object.fromEntries(PERMISSIONS.map((item) => [item.key, true])) as Perms);

  return (
    <div className="perm-box">
      <div className="action-row" style={{ marginTop: 0 }}>
        <button type="button" className="secondary" onClick={() => onChange({ ...DEFAULT_ADMIN_PERMS })}>Admin básico</button>
        <button type="button" className="secondary" onClick={all}>Todos</button>
        <button type="button" className="secondary" onClick={() => onChange({})}>Ninguno</button>
      </div>
      {groups.map((group) => (
        <div key={group}>
          <h4>{group}</h4>
          <div className="perm-grid">
            {PERMISSIONS.filter((item) => item.group === group).map((item) => (
              <label className="perm" key={item.key}>
                <input type="checkbox" checked={value[item.key] === true} onChange={(event) => set(item.key, event.target.checked)} />
                <span>
                  <strong>{item.label}</strong>
                  <small className="muted">{item.hint}</small>
                </span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
