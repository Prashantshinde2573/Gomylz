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
import { StayCarousel } from "@/components/StayCarousel";
import { Trending } from "@/components/Trending";
import { WhyPlanSection } from "@/components/WhyPlanSection";
import { BACKERS } from "@/lib/assets";
import { toISO } from "@/lib/dates";
import { trendingTrips } from "@/lib/demo";
import { FAQS } from "@/lib/faq";

export const revalidate = 3600;

const STAYS = [
  { title: "A resort by the water", preview: "Discover beautiful waterfront resorts with the right amenities, location and budget for your next getaway.", prompt: "Find a waterfront resort in [destination] for [guests], from [check-in] to [check-out], within [nightly budget]. Prioritize [amenities].", image: "/images/stays/resort.jpg" },
  { title: "A boutique city stay", preview: "Find character-filled boutique hotels in a neighbourhood you’ll love, with the comforts that matter to you.", prompt: "Find a boutique hotel in [city] for [guests], from [check-in] to [check-out], within [nightly budget], near [neighbourhood].", image: "/images/stays/boutique.jpg" },
  { title: "A weekend hideaway", preview: "Discover inviting hideaways for a refreshing weekend escape, matched to your preferred setting and budget.", prompt: "Find a weekend hideaway in [destination] for [guests], from [check-in] to [check-out], within [nightly budget]. We prefer [setting].", image: "/images/instagram/hotel.webp" },
  { title: "A room with a view", preview: "Find a beautiful stay with a view worth waking up to, tailored to your dates, preferences and budget.", prompt: "Find a hotel with [preferred view] in [destination] for [guests], from [check-in] to [check-out], within [nightly budget].", image: "/images/stays/view.jpg" },
];

const BOOKING = [
  { tag: "Flights", title: "Compare the full fare", copy: "Check the route, baggage allowance, and any fees before you choose.", cta: "Search flights and stays", href: "#top", image: "/images/booking/flight-editorial.jpg" },
  { tag: "Booking terms", title: "Know what can change", copy: "Review the supplier’s rules for changes, cancellations, and refunds.", cta: "Read booking terms", href: "https://gomylz.com/terms-and-conditions", image: "/images/booking/planning-editorial.jpg" },
  { tag: "Stays", title: "Find a stay that fits", copy: "Compare room rates, check-in times, and what’s included in your stay.", cta: "Explore stays", href: "#stays", image: "/images/booking/stay-editorial.jpg" },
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

        <StayCarousel stays={STAYS} />

        <div className="hero-trust-row">
          <div className="partner-band">
            <span>Accredited &amp; backed by</span>
            <div className="backer-carousel">
              <div className="backer-track">
                {[0, 1].map(copy => <ul key={copy} className={copy ? "backer-copy" : undefined} aria-label={copy ? undefined : "Accreditation and backers"} aria-hidden={copy ? true : undefined}>
                  {BACKERS.map(backer => <li key={backer.name}><img src={backer.src} alt={copy ? "" : backer.name} style={{ height: backer.height * 1.25 }} loading="lazy" /></li>)}
                </ul>)}
              </div>
            </div>
          </div>
        </div>

        <BookingJourney />

        <Trending initial={trendingTrips("LON", toISO(new Date()))} booking={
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
                  <a className="btn-outline on-dark" href={href}>{cta} <FlyIcon /></a>
                </div>
              </article>
            ))}
          </div>
        </section>

        } />

        <WhyPlanSection />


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
          <div className="faq-media">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/faq/travel-planning.jpg"
              alt="Travel map with a camera, notebook and leather backpack ready for a new journey"
              width={1800}
              height={1422}
              loading="lazy"
            />
          </div>
          <div className="faq-content">
            <div className="faq-head section-intro">
              <span className="eyebrow">FAQs</span>
              <h2 id="faq-title">Frequently asked questions.</h2>
            </div>
            <div className="faq-list">
              {FAQS.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}<PlusIcon size={18} /></summary><p>{item.a} {item.href && <a href={item.href}>{item.linkLabel} <FlyIcon /></a>}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

      </main>
    </>
  );
}
