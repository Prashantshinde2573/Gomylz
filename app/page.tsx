import { FeatureVisual } from "@/components/FeatureVisual";
import Link from "next/link";
import { InstagramShowcase } from "@/components/InstagramPosts";
import { ReviewWall } from "@/components/ReviewWall";
import { BookingJourney } from "@/components/BookingJourney";
import { HeroExperience } from "@/components/HeroExperience";
import { Nav } from "@/components/Nav";
import {
  FlyIcon, BedIcon, PlaneIcon, PlusIcon, TicketIcon,
} from "@/components/Icons";
import { SectionMotion } from "@/components/SectionMotion";
import { SearchPanel } from "@/components/SearchPanel";
import { Trending } from "@/components/Trending";
import { BACKERS } from "@/lib/assets";
import { toISO } from "@/lib/dates";
import { trendingTrips } from "@/lib/demo";
import { FAQS } from "@/lib/faq";

export const revalidate = 3600;

const STAYS = [
  { title: "A resort by the water", preview: "Discover beautiful waterfront resorts with the right amenities, location and budget for your next getaway.", prompt: "Find a waterfront resort in [destination] for [guests], from [check-in] to [check-out], within [nightly budget]. Prioritize [amenities].", photo: "1571896349842-33c89424de2d", fallback: "how-3.jpg" },
  { title: "A boutique city stay", preview: "Find character-filled boutique hotels in a neighbourhood you’ll love, with the comforts that matter to you.", prompt: "Find a boutique hotel in [city] for [guests], from [check-in] to [check-out], within [nightly budget], near [neighbourhood].", photo: "1611892440504-42a792e24d32", fallback: "how-1.jpg" },
  { title: "A weekend hideaway", preview: "Discover inviting hideaways for a refreshing weekend escape, matched to your preferred setting and budget.", prompt: "Find a weekend hideaway in [destination] for [guests], from [check-in] to [check-out], within [nightly budget]. We prefer [setting].", photo: "1566073771259-6a8506099945", fallback: "how-3.jpg" },
  { title: "A room with a view", preview: "Find a beautiful stay with a view worth waking up to, tailored to your dates, preferences and budget.", prompt: "Find a hotel with [preferred view] in [destination] for [guests], from [check-in] to [check-out], within [nightly budget].", photo: "1542314831-068cd1dbfeeb", fallback: "how-2.jpg" },
];

const FEATURES = [
  { image: "voice", title: "Search in your own words", copy: "Start with an idea or give Mylz the details you already know." },
  { image: "calendar", title: "Use the search form", copy: "Choose airports or a hotel destination, dates, and the people travelling." },
  { image: "chat", title: "Book through MylzAI", copy: "Compare your options and book flights and stays through MylzAI." },
  { image: "suppliers", title: "Search across suppliers", copy: "Mylz brings airline and accommodation options into the same workspace." },
  { image: "ticket", title: "IATA TIDS registered", copy: "Mylz is listed as a travel sales intermediary and tickets through licensed partners." },
  { image: "support", title: "Speak to the Mylz team", copy: "Contact Mylz for help with changes, cancellations, and travel disruptions." },
];

const BOOKING = [
  { tag: "Flights", title: "Compare the full fare", copy: "Check the route, baggage allowance, and any fees before you choose.", cta: "Search flights and stays", href: "#top", image: "/images/booking/flights.webp" },
  { tag: "Booking terms", title: "Know what can change", copy: "Review the supplier’s rules for changes, cancellations, and refunds.", cta: "Read booking terms", href: "https://gomylz.com/terms-and-conditions", image: "/images/booking/booking-terms.webp" },
  { tag: "Stays", title: "Find a stay that fits", copy: "Compare room rates, check-in times, and what’s included in your stay.", cta: "Explore stays", href: "#stays", image: "/images/booking/stays.webp" },
];


export default function HomePage() {
  return (
    <>
      <Nav />
      <main className="travel-home">
        <SectionMotion />
        <HeroExperience stats={
          <ul className="journey-stats-grid" aria-label="Mylz travel coverage">
            <li className="journey-stat-group">
              <span className="stat-icon" aria-hidden="true"><PlaneIcon size={28}/></span>
              <div className="stat-copy"><strong aria-label="380+"><span aria-hidden="true" data-count-target="380" data-count-suffix="+" data-count-final="380+">380+</span></strong><span>Major airlines</span></div>
            </li>
            <li className="journey-stat-group">
              <span className="stat-icon" aria-hidden="true"><BedIcon size={28}/></span>
              <div className="stat-copy"><strong aria-label="1M+"><span aria-hidden="true" data-count-target="1000000" data-count-scale="1000000" data-count-decimals="2" data-count-suffix="M+" data-count-final="1M+">1M+</span></strong><span>Stays</span></div>
            </li>
            <li className="journey-stat-group">
              <span className="stat-icon" aria-hidden="true"><TicketIcon size={28}/></span>
              <div className="stat-copy"><strong>IATA</strong><span>TIDS 96192412</span></div>
            </li>
          </ul>
        }>
            <div className="hero-inner">
              <div className="hero-grid">
                <div className="hero-head">
                  <h1>Plan. Book. <em>Go.</em></h1>
                  <p className="hero-sub">Find flights and stays in one conversation.</p>
                </div>
              </div>
              <SearchPanel />
            </div>
        </HeroExperience>

        <div className="hero-trust-row">
          <div className="partner-band">
            <span>Accredited &amp; backed by</span>
            <ul aria-label="Accreditation and backers">
              {BACKERS.map((backer) => (
                <li key={backer.name}><img src={backer.src} alt={backer.name} style={{ height: backer.height }} loading="lazy" /></li>
              ))}
            </ul>
          </div>
        </div>

        <section className="stay-edit" id="stays" aria-labelledby="stay-title">
          <div className="stay-heading">
            <div className="section-intro">
              <h2 id="stay-title">Find your kind of stay.</h2>
              <p>A beachfront escape, a city weekend, or somewhere with a view. Pick a starting point and make the search your own.</p>
            </div>
            <Link className="btn-outline sm" href="/#trending">Explore Destinations <FlyIcon /></Link>
          </div>
          <div className="stay-grid">
            {STAYS.map(({ title, preview, prompt, photo, fallback }) => (
              <Link
                className="stay-tile"
                href={`/chat?draft=${encodeURIComponent(prompt)}`}
                aria-label={`${title}. Open an editable stay prompt in chat.`}
                key={title}
                prefetch={false}
              >
                <span className="stay-photo" aria-hidden="true" style={{ backgroundImage: `url(https://images.unsplash.com/photo-${photo}?auto=format&fit=crop&w=1050&q=80), url(/images/how/${fallback})` }} /><span className="stay-copy"><span className="stay-title">{title}</span><span className="stay-preview"><span className="stay-prompt">{preview}</span></span></span><span className="round-arrow"><FlyIcon /></span>
              </Link>
            ))}
          </div>
        </section>

        <BookingJourney />

        <Trending initial={trendingTrips("LON", toISO(new Date()))} />

        <section className="feature-section" id="how" aria-labelledby="feature-title">
          <div className="section-intro centered">
            <h2 id="feature-title">Why plan with mylz?</h2>
            <p>Search the way you like, see your options, and know where to turn if plans change.</p>
          </div>
          <div className="feature-bento" tabIndex={0} role="group" aria-label="Mylz travel features">
            {FEATURES.map(({ image, title, copy }) => (
              <article className={`feature-bento-card feature-bento-${image}`} key={title}>
                <div className="feature-bento-copy">
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </div>
                <FeatureVisual type={image} />
              </article>
            ))}
          </div>
        </section>

        <section className="booking-section" id="fee" aria-labelledby="booking-title">
          <div className="section-intro centered">
            <h2 id="booking-title">What to check before you book.</h2>
            <p>Mylz connects you with travel suppliers. Review the price and conditions for the option you choose.</p>
          </div>
          <div className="booking-grid">
            {BOOKING.map(({ tag, title, copy, cta, href, image }) => (
              <article className="booking-card" key={title}>
                <img className="booking-card-photo" src={image} alt="" loading="lazy" />
                <div className="booking-card-copy">
                  <span className="booking-card-tag">{tag}</span>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                  <a className="booking-card-cta" href={href}>{cta} <FlyIcon /></a>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="reviews" aria-labelledby="reviews-title">
          <div className="section-intro centered">
            <span className="eyebrow">Testimonials</span>
            <h2 id="reviews-title">What Our Customers Say</h2>
            <p>Sample traveller stories to inspire your next escape.</p>
          </div>
          <ReviewWall />
        </section>

        <InstagramShowcase />

        <section className="faq" id="faq" aria-labelledby="faq-title">
          <div className="faq-head section-intro"><h2 id="faq-title">Frequently asked questions.</h2></div>
          <div className="faq-list">
            {FAQS.map((item) => (
              <details key={item.q}>
                <summary>{item.q}<PlusIcon size={18} /></summary><p>{item.a} {item.href && <a href={item.href}>{item.linkLabel} <FlyIcon /></a>}</p>
              </details>
            ))}
          </div>
        </section>

      </main>
    </>
  );
}
