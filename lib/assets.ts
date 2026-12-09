// Official partner marks are loaded from the live Mylz site.
const BASE = "https://gomylz.com/images";

export const LOGO = { src: "/images/mylz-wordmark.svg", width: 103, height: 36 };

/** First frame of the hero video: shown while it loads and to visitors who prefer less motion. */
export const HERO_POSTER = "/videos/gomylz-hero-poster.jpg";

/** Current homepage background video and its matching still frame. */
export const HERO_VIDEO = "/videos/hero-cinematic-1080p.mp4";
export const HOMEPAGE_HERO_POSTER = "/videos/hero-cinematic-poster.jpg";

export const BACKERS = [
  // Heights balance each logo's visual weight inside its tile.
  { name: "IATA accredited", src: `${BASE}/iata-tids-logo.png`, height: 44 },
  { name: "NVIDIA Inception Program", src: `${BASE}/nvidia-inception-logo.png`, height: 34 },
  { name: "AWS Activate", src: `${BASE}/aws-activate-logo-v3.svg`, height: 22 },
  { name: "INSEAD AI Venture Lab", src: `${BASE}/insead-ai-venture-lab.png`, height: 42 },
];

/** Local, landscape editorial photography; source credits live beside the assets. */
export const DESTINATION_PHOTOS: Partial<Record<string, string>> = {
  LIS: "/images/trending/destinations/lisbon.jpg",
  ROM: "/images/trending/destinations/rome.jpg",
  DXB: "/images/trending/destinations/dubai.jpg",
  IST: "/images/trending/destinations/istanbul.jpg",
  DPS: "/images/trending/destinations/bali.jpg",
  NYC: "/images/trending/destinations/new-york.jpg",
  TYO: "/images/trending/destinations/tokyo.jpg",
  BCN: "/images/trending/destinations/barcelona.jpg",
};
