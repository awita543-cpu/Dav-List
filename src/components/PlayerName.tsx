import { safeColor } from "@/lib/perms";

type Props = {
  name: string;
  color?: string | null;
  roleLabel?: string | null;
  roleColor?: string | null;
  verified?: boolean;
};

/** Nombre con el color elegido por el owner, y la etiqueta de rango si la cuenta está vinculada. */
export function PlayerName({ name, color, roleLabel, roleColor, verified }: Props) {
  const tint = safeColor(roleColor);
  return (
    <>
      <strong style={{ color: safeColor(color) }}>{name}</strong>
      {verified && (
        <span className="role-tag" style={tint ? { color: tint, borderColor: tint } : undefined} title="Cuenta verificada">
          ✔ {roleLabel || "Verificado"}
        </span>
      )}
    </>
  );
}
