import { countryByCode, flagUrl } from "@/lib/countries";

type FlagProps = { code?: string | null; name?: string | null; className?: string };

export function Flag({ code, name, className = "" }: FlagProps) {
  if (!code) return null;
  const label = name || countryByCode(code)?.name || code;
  return (
    <img
      className={`flag ${className}`.trim()}
      src={flagUrl(code, 40)}
      srcSet={`${flagUrl(code, 80)} 2x`}
      alt={label}
      title={label}
      loading="lazy"
    />
  );
}

export function CountryLabel({ code, name }: { code?: string | null; name?: string | null }) {
  const label = name || countryByCode(code)?.name;
  if (!code && !label) return <>—</>;
  return (
    <span className="country">
      <Flag code={code} name={label} />
      {label}
    </span>
  );
}
