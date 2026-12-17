const RAW =
  "AR:Argentina|BO:Bolivia|BR:Brasil|CL:Chile|CO:Colombia|CR:Costa Rica|CU:Cuba|DO:República Dominicana|EC:Ecuador|SV:El Salvador|GT:Guatemala|HN:Honduras|MX:México|NI:Nicaragua|PA:Panamá|PY:Paraguay|PE:Perú|PR:Puerto Rico|UY:Uruguay|VE:Venezuela|US:Estados Unidos|CA:Canadá|ES:España|PT:Portugal|FR:Francia|DE:Alemania|IT:Italia|GB:Reino Unido|IE:Irlanda|NL:Países Bajos|BE:Bélgica|CH:Suiza|AT:Austria|SE:Suecia|NO:Noruega|DK:Dinamarca|FI:Finlandia|IS:Islandia|LU:Luxemburgo|MT:Malta|CY:Chipre|PL:Polonia|CZ:Chequia|SK:Eslovaquia|HU:Hungría|RO:Rumanía|BG:Bulgaria|GR:Grecia|HR:Croacia|RS:Serbia|SI:Eslovenia|BA:Bosnia y Herzegovina|AL:Albania|MK:Macedonia del Norte|ME:Montenegro|MD:Moldavia|UA:Ucrania|BY:Bielorrusia|RU:Rusia|LT:Lituania|LV:Letonia|EE:Estonia|GE:Georgia|AM:Armenia|AZ:Azerbaiyán|TR:Turquía|IL:Israel|LB:Líbano|JO:Jordania|SA:Arabia Saudita|AE:Emiratos Árabes Unidos|QA:Catar|KW:Kuwait|IR:Irán|IQ:Irak|EG:Egipto|MA:Marruecos|DZ:Argelia|TN:Túnez|NG:Nigeria|GH:Ghana|SN:Senegal|CM:Camerún|ET:Etiopía|KE:Kenia|TZ:Tanzania|UG:Uganda|AO:Angola|ZA:Sudáfrica|IN:India|PK:Pakistán|BD:Bangladés|LK:Sri Lanka|NP:Nepal|CN:China|HK:Hong Kong|TW:Taiwán|JP:Japón|KR:Corea del Sur|MN:Mongolia|KZ:Kazajistán|UZ:Uzbekistán|ID:Indonesia|MY:Malasia|SG:Singapur|TH:Tailandia|VN:Vietnam|PH:Filipinas|AU:Australia|NZ:Nueva Zelanda|JM:Jamaica|TT:Trinidad y Tobago|HT:Haití|BS:Bahamas|BZ:Belice|GY:Guyana|SR:Surinam";

export type Country = { code: string; name: string };

export const COUNTRIES: Country[] = RAW.split("|")
  .map((entry) => {
    const [code, name] = entry.split(":");
    return { code, name };
  })
  .sort((a, b) => a.name.localeCompare(b.name, "es"));

const ALIASES: Record<string, string> = {
  usa: "US",
  eeuu: "US",
  "ee uu": "US",
  uk: "GB",
  "gran bretana": "GB",
  inglaterra: "GB",
  holanda: "NL",
  rd: "DO",
  "republica dominicana": "DO",
};

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.]/g, "")
    .trim()
    .toLowerCase();
}

export function countryByCode(code?: string | null): Country | undefined {
  if (!code) return undefined;
  return COUNTRIES.find((country) => country.code === code.toUpperCase());
}

export function countryByName(text?: string | null): Country | undefined {
  if (!text) return undefined;
  const key = normalize(text);
  if (!key) return undefined;
  const aliasCode = ALIASES[key];
  if (aliasCode) return countryByCode(aliasCode);
  return COUNTRIES.find(
    (country) => normalize(country.name) === key || country.code.toLowerCase() === key,
  );
}

export function flagUrl(code: string, width: 20 | 40 | 80 | 160): string {
  return `https://flagcdn.com/w${width}/${code.toLowerCase()}.png`;
}
