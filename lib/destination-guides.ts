export const DISCOVERY_STYLES = ["budget", "luxury", "adventure", "family", "couple", "quiet", "beach", "culture", "nature"] as const;
export type DiscoveryStyle = typeof DISCOVERY_STYLES[number];

type PlaceFact = {
  name: string;
  detail: string;
  styles: readonly DiscoveryStyle[];
  source: string;
  url: string;
};

// Editorial facts from the linked tourism authorities. These describe places, not inventory.
export const DESTINATION_GUIDES: Readonly<Record<string, PlaceFact>> = {
  GOI: {
    name: "Palolem Beach",
    detail: "A white-sand beach sheltered between two headlands in South Goa.",
    styles: ["beach", "couple"],
    source: "Government of Goa",
    url: "https://www.goa.gov.in/places/palolem-beach/",
  },
  PNQ: {
    name: "Sinhagad Fort",
    detail: "A hill fort southwest of Pune with trekking routes and Sahyadri views.",
    styles: ["adventure", "nature", "culture"],
    source: "Maharashtra Tourism",
    url: "https://maharashtratourism.gov.in/fort/sinhagad/",
  },
  LIS: {
    name: "Cascais coast",
    detail: "A coastal train from Lisbon reaches beaches around Carcavelos, Oeiras and Cascais.",
    styles: ["beach", "family", "couple", "adventure"],
    source: "Visit Lisboa",
    url: "https://www.visitlisboa.com/en/places/beaches-of-cascais",
  },
  DXB: {
    name: "Dubai coastline",
    detail: "Free public beaches include Kite Beach and Sunset Beach. The coast also has beach clubs and high-end resorts.",
    styles: ["beach", "budget", "luxury", "adventure"],
    source: "Visit Dubai",
    url: "https://www.visitdubai.com/en/things-to-do/itineraries/soak-up-the-sun",
  },
  SIN: {
    name: "Gardens by the Bay",
    detail: "The outdoor gardens offer free general entry. Some attractions, including the conservatories, charge admission.",
    styles: ["budget", "family", "nature"],
    source: "Singapore Tourism Board",
    url: "https://www.visitsingapore.com/neighbourhood/featured-neighbourhood/marina-bay/gardens-by-the-bay/",
  },
  ZRH: {
    name: "Uetliberg",
    detail: "A mountain recreation area above Zurich with trails, including an easier family hike.",
    styles: ["quiet", "nature", "family", "adventure"],
    source: "Zürich Tourism",
    url: "https://www.zuerich.com/en/sightseeing-activities/excursions-from-zurich/near-zurich/uetliberg",
  },
  DPS: {
    name: "Sanur Beach",
    detail: "Offshore reefs shelter much of the shoreline, creating shallow lagoons for swimming and snorkelling.",
    styles: ["quiet", "beach", "nature", "adventure"],
    source: "Indonesia Travel",
    url: "https://www.indonesia.travel/gb/en/destination/bali-nusa-tenggara/bali/sanur0",
  },
  PAR: {
    name: "Square du Vert-Galant",
    detail: "A free riverside garden at the western tip of the Île de la Cité, suited to a stroll beside the Seine.",
    styles: ["budget", "couple", "quiet", "nature"],
    source: "Paris je t’aime",
    url: "https://parisjetaime.com/eng/culture/square-du-vert-galant-p1128",
  },
  BCN: {
    name: "Mirador de l’Alcalde",
    detail: "Terraced gardens and fountains on Montjuïc look out over Barcelona and the port.",
    styles: ["quiet", "couple", "nature"],
    source: "Turisme de Barcelona",
    url: "https://bid.barcelonaturisme.com/wv3/en/page/1943/mirador-de-l-alcalde.html",
  },
  LON: {
    name: "London’s free museums",
    detail: "Many museums and galleries have free general admission, including the National Gallery and Tate Modern.",
    styles: ["budget", "culture", "family"],
    source: "Visit London",
    url: "https://www.visitlondon.com/things-to-do/sightseeing/london-attraction/museum/free-museums-in-London",
  },
};
