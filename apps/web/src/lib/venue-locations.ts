export interface VenueAddress {
  streetAddress: string;
  addressLocality: string;
  addressRegion: string;
  postalCode: string;
  /** ISO 3166-1 alpha-2 country code. */
  addressCountry: string;
}

export interface VenueLocation {
  /** ESPN venue id, useful when refreshing the factual address data. */
  espnId: string;
  /** Current and former names used by ESPN and stored game data. */
  names: readonly string[];
  address: VenueAddress;
  /** Human-readable source used to curate the factual address. */
  source: string;
}

/**
 * Curated factual venue addresses for structured data, reviewed on 2026-12-19.
 *
 * Sources were cross-checked against ESPN core venue records, the linked venue
 * reference pages and official venue pages. ESPN supplies venue ids, names and
 * most postal codes; the linked references supply street addresses. Manual
 * overrides resolve stale names and conflicting postal codes. No third-party
 * stadium images are copied into this project.
 *
 * If a venue is not listed here, the event helper deliberately emits no
 * SportsEvent rather than inventing an address or emitting invalid markup.
 */
export const VENUE_LOCATIONS: readonly VenueLocation[] = [
  {
    espnId: "3687",
    names: ["AT&T Stadium"],
    address: { streetAddress: "1 AT&T Way", addressLocality: "Arlington", addressRegion: "TX", postalCode: "76011", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/AT%26T_Stadium",
  },
  {
    espnId: "3752",
    names: ["Acrisure Stadium", "Heinz Field"],
    address: { streetAddress: "100 Art Rooney Avenue", addressLocality: "Pittsburgh", addressRegion: "PA", postalCode: "15212", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Acrisure_Stadium",
  },
  {
    espnId: "6501",
    names: ["Allegiant Stadium"],
    address: { streetAddress: "3333 Al Davis Way", addressLocality: "Las Vegas", addressRegion: "NV", postalCode: "89118", addressCountry: "US" },
    source: "https://www.allegiantstadium.com/",
  },
  {
    espnId: "3622",
    names: ["Arrowhead Stadium", "GEHA Field at Arrowhead Stadium"],
    address: { streetAddress: "1 Arrowhead Drive", addressLocality: "Kansas City", addressRegion: "MO", postalCode: "64129", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Arrowhead_Stadium",
  },
  {
    espnId: "3628",
    names: ["Bank of America Stadium"],
    address: { streetAddress: "800 South Mint Street", addressLocality: "Charlotte", addressRegion: "NC", postalCode: "28202", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Bank_of_America_Stadium",
  },
  {
    espnId: "3493",
    names: ["Caesars Superdome", "Mercedes-Benz Superdome", "Louisiana Superdome"],
    address: { streetAddress: "1500 Sugar Bowl Drive", addressLocality: "New Orleans", addressRegion: "LA", postalCode: "70112", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Caesars_Superdome",
  },
  {
    espnId: "3937",
    names: ["Empower Field at Mile High", "Sports Authority Field at Mile High"],
    address: { streetAddress: "1701 Mile High Stadium Circle", addressLocality: "Denver", addressRegion: "CO", postalCode: "80204", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Empower_Field_at_Mile_High",
  },
  {
    espnId: "8219",
    names: ["Estadio Banorte", "Estadio Azteca", "Azteca Stadium"],
    address: { streetAddress: "Calzada de Tlalpan 3465", addressLocality: "Ciudad de México", addressRegion: "CDMX", postalCode: "04650", addressCountry: "MX" },
    source: "https://mexicocity.cdmx.gob.mx/venues/estadio-banorte/?lang=en",
  },
  {
    espnId: "3712",
    names: ["EverBank Stadium", "EverBank Field", "TIAA Bank Field", "Jacksonville Municipal Stadium"],
    address: { streetAddress: "1 EverBank Stadium Drive", addressLocality: "Jacksonville", addressRegion: "FL", postalCode: "32202", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/EverBank_Stadium",
  },
  {
    espnId: "11930",
    names: ["FC Bayern Munich Stadium", "Allianz Arena"],
    address: { streetAddress: "Franz-Beckenbauer-Platz 5", addressLocality: "Munich", addressRegion: "Bavaria", postalCode: "80939", addressCountry: "DE" },
    source: "https://allianz-arena.com/en/imprint",
  },
  {
    espnId: "3727",
    names: ["Ford Field"],
    address: { streetAddress: "2000 Brush Street", addressLocality: "Detroit", addressRegion: "MI", postalCode: "48226", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Ford_Field",
  },
  {
    espnId: "3738",
    names: ["Gillette Stadium"],
    address: { streetAddress: "1 Patriot Place", addressLocality: "Foxborough", addressRegion: "MA", postalCode: "02035", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Gillette_Stadium",
  },
  {
    espnId: "3948",
    names: ["Hard Rock Stadium", "Sun Life Stadium", "Pro Player Stadium"],
    address: { streetAddress: "347 Don Shula Drive", addressLocality: "Miami Gardens", addressRegion: "FL", postalCode: "33056", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Hard_Rock_Stadium",
  },
  {
    espnId: "11938",
    names: ["Highmark Stadium", "Ralph Wilson Stadium", "New Era Field"],
    address: { streetAddress: "10 Bills Plaza", addressLocality: "Orchard Park", addressRegion: "NY", postalCode: "14127", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Highmark_Stadium_(New_York)",
  },
  {
    espnId: "3679",
    names: ["Huntington Bank Field", "FirstEnergy Stadium", "Cleveland Browns Stadium"],
    address: { streetAddress: "100 Alfred Lerner Way", addressLocality: "Cleveland", addressRegion: "OH", postalCode: "44113", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Huntington_Bank_Field",
  },
  {
    espnId: "3798",
    names: ["Lambeau Field"],
    address: { streetAddress: "1265 Lombardi Avenue", addressLocality: "Green Bay", addressRegion: "WI", postalCode: "54304", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Lambeau_Field",
  },
  {
    espnId: "4738",
    names: ["Levi's Stadium", "Levis Stadium"],
    address: { streetAddress: "4900 Marie P DeBartolo Way", addressLocality: "Santa Clara", addressRegion: "CA", postalCode: "95054", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Levi%27s_Stadium",
  },
  {
    espnId: "3806",
    names: ["Lincoln Financial Field"],
    address: { streetAddress: "1020 Pattison Avenue", addressLocality: "Philadelphia", addressRegion: "PA", postalCode: "19147", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Lincoln_Financial_Field",
  },
  {
    espnId: "3812",
    names: ["Lucas Oil Stadium"],
    address: { streetAddress: "500 South Capitol Avenue", addressLocality: "Indianapolis", addressRegion: "IN", postalCode: "46225", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Lucas_Oil_Stadium",
  },
  {
    espnId: "3673",
    names: ["Lumen Field", "CenturyLink Field", "Seahawks Stadium"],
    address: { streetAddress: "800 Occidental Avenue South", addressLocality: "Seattle", addressRegion: "WA", postalCode: "98134", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Lumen_Field",
  },
  {
    espnId: "3814",
    names: ["M&T Bank Stadium"],
    address: { streetAddress: "1101 Russell Street", addressLocality: "Baltimore", addressRegion: "MD", postalCode: "21230", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/M%26T_Bank_Stadium",
  },
  {
    espnId: "11931",
    names: ["Maracanã Stadium", "Maracana Stadium", "Estádio Jornalista Mário Filho"],
    address: { streetAddress: "Rua Professor Eurico Rabelo, s/n", addressLocality: "Rio de Janeiro", addressRegion: "RJ", postalCode: "20271-150", addressCountry: "BR" },
    source: "https://en.wikipedia.org/wiki/Maracan%C3%A3_Stadium",
  },
  {
    espnId: "9119",
    names: ["Melbourne Cricket Ground", "MCG"],
    address: { streetAddress: "120 Barassi Way", addressLocality: "East Melbourne", addressRegion: "VIC", postalCode: "3002", addressCountry: "AU" },
    source: "https://en.wikipedia.org/wiki/Melbourne_Cricket_Ground",
  },
  {
    espnId: "5348",
    names: ["Mercedes-Benz Stadium"],
    address: { streetAddress: "1 AMB Drive Northwest", addressLocality: "Atlanta", addressRegion: "GA", postalCode: "30313", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Mercedes-Benz_Stadium",
  },
  {
    espnId: "3839",
    names: ["MetLife Stadium"],
    address: { streetAddress: "1 MetLife Stadium Drive", addressLocality: "East Rutherford", addressRegion: "NJ", postalCode: "07073", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/MetLife_Stadium",
  },
  {
    espnId: "3810",
    names: ["Nissan Stadium", "LP Field", "Nissan Stadium (Nashville)"],
    address: { streetAddress: "1 Titans Way", addressLocality: "Nashville", addressRegion: "TN", postalCode: "37213", addressCountry: "US" },
    source: "https://nissanstadium.com/contact/",
  },
  {
    espnId: "3719",
    names: ["Northwest Stadium", "FedExField", "FedEx Field"],
    address: { streetAddress: "1600 Ring Road", addressLocality: "Landover", addressRegion: "MD", postalCode: "20785", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Northwest_Stadium",
  },
  {
    espnId: "3874",
    names: ["Paycor Stadium", "Paul Brown Stadium"],
    address: { streetAddress: "1 Paycor Stadium", addressLocality: "Cincinnati", addressRegion: "OH", postalCode: "45202", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Paycor_Stadium",
  },
  {
    espnId: "3886",
    names: ["Raymond James Stadium"],
    address: { streetAddress: "4201 North Dale Mabry Highway", addressLocality: "Tampa", addressRegion: "FL", postalCode: "33607", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Raymond_James_Stadium",
  },
  {
    espnId: "3891",
    names: ["Reliant Stadium", "NRG Stadium"],
    address: { streetAddress: "1 Reliant Parkway", addressLocality: "Houston", addressRegion: "TX", postalCode: "77054", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Reliant_Stadium",
  },
  {
    espnId: "1353",
    names: ["Santiago Bernabéu", "Santiago Bernabeu", "Estadio Santiago Bernabéu"],
    address: { streetAddress: "Av. de Concha Espina 1", addressLocality: "Madrid", addressRegion: "Madrid", postalCode: "28036", addressCountry: "ES" },
    source: "https://en.wikipedia.org/wiki/Santiago_Bernab%C3%A9u_Stadium",
  },
  {
    espnId: "7065",
    names: ["SoFi Stadium"],
    address: { streetAddress: "1001 South Stadium Drive", addressLocality: "Inglewood", addressRegion: "CA", postalCode: "90301", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/SoFi_Stadium",
  },
  {
    espnId: "3933",
    names: ["Soldier Field"],
    address: { streetAddress: "1410 Special Olympics Drive", addressLocality: "Chicago", addressRegion: "IL", postalCode: "60605", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/Soldier_Field",
  },
  {
    espnId: "1781",
    names: ["Stade de France"],
    address: { streetAddress: "ZAC du Cornillon Nord", addressLocality: "Saint-Denis", addressRegion: "Île-de-France", postalCode: "93216", addressCountry: "FR" },
    source: "https://www.stadefrance.com/en/practical-information/how-to-get-there",
  },
  {
    espnId: "3970",
    names: ["State Farm Stadium", "University of Phoenix Stadium"],
    address: { streetAddress: "1 Cardinals Drive", addressLocality: "Glendale", addressRegion: "AZ", postalCode: "85305", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/State_Farm_Stadium",
  },
  {
    espnId: "5534",
    names: ["Tottenham Hotspur Stadium"],
    address: { streetAddress: "782 High Road", addressLocality: "London", addressRegion: "England", postalCode: "N17 0BX", addressCountry: "GB" },
    source: "https://www.tottenhamhotspurstadium.com/",
  },
  {
    espnId: "5239",
    names: ["U.S. Bank Stadium", "US Bank Stadium"],
    address: { streetAddress: "401 Chicago Avenue", addressLocality: "Minneapolis", addressRegion: "MN", postalCode: "55415", addressCountry: "US" },
    source: "https://en.wikipedia.org/wiki/U.S._Bank_Stadium",
  },
  {
    espnId: "2455",
    names: ["Wembley Stadium", "Wembley Stadium (London)"],
    address: { streetAddress: "South Way", addressLocality: "London", addressRegion: "England", postalCode: "HA9 0WS", addressCountry: "GB" },
    source: "https://en.wikipedia.org/wiki/Wembley_Stadium",
  },
] as const;

/** Normalize punctuation, accents and spacing so provider aliases share one entry. */
export function normalizeVenueName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");
}

const VENUES_BY_NAME = new Map<string, VenueLocation>();
for (const venue of VENUE_LOCATIONS) {
  for (const name of venue.names) VENUES_BY_NAME.set(normalizeVenueName(name), venue);
}

export function findVenueLocation(name: string | null | undefined): VenueLocation | null {
  if (!name?.trim()) return null;
  return VENUES_BY_NAME.get(normalizeVenueName(name)) ?? null;
}
