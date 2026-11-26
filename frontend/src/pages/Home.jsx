import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Activity,
  ArrowRight,
  CalendarDays,
  CarFront,
  Cpu,
  MoveUpRight,
  ShieldCheck,
  Wrench
} from 'lucide-react';

import { cars, photo } from './Models';

export default function Home() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const context = gsap.context(() => {
      gsap
        .utils
        .toArray('.section-heading, .benefit, .innovation-card, .discover-card')
        .forEach((element) => {
          gsap.from(element, {
            y: 22,
            opacity: 0,
            duration: 0.65,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: element,
              start: 'top 88%',
              once: true
            }
          });
        });
    });

    return () => context.revert();
  }, []);

  return (
    <main>
      <section className="hero">
        <div className="hero-image" />
        <div className="hero-content">
          <p className="eyebrow">
            <span /> YOUR CAR. OUR COMMITMENT.
          </p>
          <h1>
            Every journey
            <br />
            deserves <em>better care.</em>
          </h1>
          <p className="hero-copy">
            One intelligent place to manage your vehicles, schedule expert
            service and stay ahead of every mile. Any make. Any model.
          </p>
          <div className="hero-actions">
            <Link to="/register" className="btn-primary">
              Get started <ArrowRight size={18} />
            </Link>
            <Link to="/models" className="btn-ghost">
              Explore vehicles
            </Link>
          </div>
          <div className="hero-foot">
            <span>01 / 03</span>
            <span className="hero-line" />
            <span>CARE THAT MOVES WITH YOU</span>
          </div>
        </div>
        <div className="hero-caption">ENGINEERED FOR EVERY DRIVER</div>
      </section>

      <section className="intro section" id="about">
        <div>
          <p className="eyebrow dark">THE AUTOSPHERE EXPERIENCE</p>
          <h2>
            All your car care.
            <br />
            <em>One connected space.</em>
          </h2>
        </div>
        <p className="intro-copy">
          From your first registration to your next scheduled service,
          AutoSphere brings ownership essentials together in a simple, seamless
          experience. Any make. Any model. One place to keep moving.
        </p>
      </section>

      <section className="models-section section" id="models">
        <div className="section-heading">
          <div>
            <p className="eyebrow dark">FIND YOUR DRIVE</p>
            <h2>
              Made for every <em>kind of road.</em>
            </h2>
          </div>
          <Link to="/models" className="text-btn">
            Explore all models <ArrowRight size={16} />
          </Link>
        </div>

        <div className="car-grid">
          {cars.slice(0, 6).map((car, index) => (
            <Link
              className="car-card"
              to={`/models/${car.slug}`}
              key={car.slug}
            >
              <div className="car-image">
                <img
                  src={photo(car.image)}
                  alt={`${car.make} ${car.name}`}
                  loading="lazy"
                />
                <span>0{index + 1}</span>
              </div>
              <div className="car-info">
                <div>
                  <small>{car.make}</small>
                  <h3>{car.name}</h3>
                  <p>
                    {car.category} · {car.power}
                  </p>
                </div>
                <span className="circle-arrow">
                  <MoveUpRight size={18} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="service-band" id="services">
        <div className="service-band-image" />
        <div className="service-band-content">
          <p className="eyebrow">OWNERSHIP, MADE EASIER</p>
          <h2>
            More confidence.
            <br />
            <em>Less to think about.</em>
          </h2>
          <p>
            Book maintenance, follow service progress and keep your vehicle
            details close at hand.
          </p>
          <Link to="/register" className="btn-primary">
            Manage your vehicle <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      <section className="performance-band section">
        <div>
          <p className="eyebrow dark">PERFORMANCE, YOUR WAY</p>
          <h2>
            Every car has a
            <br />
            <em>different character.</em>
          </h2>
          <p>
            From efficient city commuters to confident long-distance SUVs,
            explore the mix of powertrains and driving styles available across
            the automotive world.
          </p>
          <Link to="/models" className="text-btn">
            Compare the collection <ArrowRight size={16} />
          </Link>
        </div>
        <div className="performance-stats">
          <div>
            <b>10</b>
            <span>FEATURED MODELS</span>
          </div>
          <div>
            <b>05</b>
            <span>VEHICLE CATEGORIES</span>
          </div>
          <div>
            <b>ALL</b>
            <span>MAKES WELCOME</span>
          </div>
        </div>
      </section>

      <section className="benefits section">
        <div className="benefit">
          <ShieldCheck />
          <h3>Your vehicles, together</h3>
          <p>Keep details for all your cars in one secure owner account.</p>
        </div>
        <div className="benefit">
          <Wrench />
          <h3>Service made simple</h3>
          <p>Request maintenance and follow every status update.</p>
        </div>
        <div className="benefit">
          <CalendarDays />
          <h3>Time that works</h3>
          <p>Book service appointments around your schedule.</p>
        </div>
        <div className="benefit">
          <Activity />
          <h3>Clear service history</h3>
          <p>Stay informed with a record of completed work.</p>
        </div>
      </section>

      <section className="driving-section">
        <div className="driving-image" />
        <div>
          <p className="eyebrow">THE DRIVING EXPERIENCE</p>
          <h2>
            Made for the miles
            <br />
            that <em>matter.</em>
          </h2>
          <p>
            AutoSphere keeps your ownership essentials organized, so you can
            spend less time managing details and more time enjoying the road.
          </p>
          <Link to="/test-drive" className="btn-primary">
            Book a test drive <ArrowRight size={17} />
          </Link>
        </div>
      </section>

      <section className="innovation-strip">
        <div>
          <p className="eyebrow">THE ROAD AHEAD</p>
          <h2>
            Better journeys begin
            <br />
            with <em>better ownership.</em>
          </h2>
        </div>
        <Link to="/innovation" className="btn-primary">
          Explore innovation <Cpu size={17} />
        </Link>
      </section>

      <footer className="footer">
        <Link to="/" className="brand">
          <span className="brand-mark">
            <CarFront />
          </span>
          AUTOSPHERE<span className="brand-dot">.</span>
        </Link>
        <div className="footer-links">
          <Link to="/models">Models</Link>
          <Link to="/discover">Discover</Link>
          <Link to="/test-drive">Test drive</Link>
          <Link to="/login">Sign in</Link>
        </div>
        <p>Automotive care, reimagined.</p>
        <span>© 2026 AUTOSPHERE. ALL RIGHTS RESERVED.</span>
      </footer>
    </main>
  );
}
