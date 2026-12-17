import { COUNTRIES } from "@/lib/countries";

type CountrySelectProps = { value: string; onChange: (code: string) => void; label?: string };

export function CountrySelect({ value, onChange, label = "PAÍS" }: CountrySelectProps) {
  return (
    <div className="field">
      <label>{label}</label>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Sin país</option>
        {COUNTRIES.map((country) => (
          <option key={country.code} value={country.code}>
            {country.name}
          </option>
        ))}
      </select>
    </div>
  );
}
