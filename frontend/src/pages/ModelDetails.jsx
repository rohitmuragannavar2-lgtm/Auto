import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

import { cars, photo } from './Models';

export default function ModelDetails() {
  const { slug } = useParams();
  const car = cars.find((item) => item.slug === slug);

  if (!car) {
    return <Navigate to="/models" replace />;
  }

  const ownershipFeatures = [
    'Owner-focused service planning',
    'Vehicle details in one secure garage',
    'Service requests and appointment tracking',
    'A clear record of completed maintenance'
  ];

  return (
    <main>
      <section
        className="detail-hero"
        style={{
          backgroundImage: `linear-gradient(90deg, #061421ed, #06142155), url(${photo(car.image)})`
        }}
      >
        <div>
          <p className="eyebrow">
            {car.make.toUpperCase()} / AUTOSPHERE COLLECTION
          </p>
          <h1>{car.name}</h1>
          <p>{car.desc}</p>
          <Link
            className="btn-primary"
            to={`/test-drive?model=${car.slug}`}
          >
            Book a test drive <ArrowRight />
          </Link>
        </div>
      </section>

      <section className="section">
        <p className="eyebrow dark">PERFORMANCE AT A GLANCE</p>
        <h2 className="detail-title">
          The details <em>that matter.</em>
        </h2>
        <div className="spec-grid">
          <div>
            <small>POWER OUTPUT</small>
            <b>{car.hp} hp</b>
          </div>
          <div>
            <small>0–100 KM/H (REFERENCE)</small>
            <b>{car.accel}</b>
          </div>
          <div>
            <small>DRIVETRAIN</small>
            <b>{car.drive}</b>
          </div>
          <div>
            <small>POWERTRAIN</small>
            <b>{car.power}</b>
          </div>
        </div>
      </section>

      <section className="detail-feature">
        <div>
          <p className="eyebrow">DESIGNED AROUND YOUR DRIVE</p>
          <h2>
            Comfort, capability
            <br />
            and confidence.
          </h2>
          <p>
            Explore a vehicle that fits your daily routine and weekend plans.
            Exact specifications, variants and equipment depend on market and
            model year; confirm with the manufacturer before purchase.
          </p>
          <Link className="btn-primary" to="/discover">
            Discover AutoSphere <ArrowRight />
          </Link>
        </div>
        <img src={photo(car.image)} alt={`${car.name} detail`} />
      </section>

      <section className="detail-feature detail-interior">
        <div>
          <p className="eyebrow">INTERIOR EXPERIENCE</p>
          <h2>
            A cabin that fits
            <br />
            your everyday.
          </h2>
          <p>
            Consider seating comfort, visibility, storage, infotainment and
            driver controls when comparing trims. Equipment varies by variant
            and model year.
          </p>
        </div>
        <div>
          <p className="eyebrow">EXTERIOR CHARACTER</p>
          <h2>
            Distinctive from
            <br />
            every angle.
          </h2>
          <p>
            Exterior design, lighting, wheel options and body proportions
            differ across the available variants. Review the exact vehicle
            specification before booking or purchasing.
          </p>
        </div>
      </section>

      <section className="section">
        <p className="eyebrow dark">THE AUTOSPHERE OWNERSHIP TOOLKIT</p>
        <div className="feature-list">
          {ownershipFeatures.map((feature) => (
            <p key={feature}>
              <CheckCircle2 /> {feature}
            </p>
          ))}
        </div>
      </section>
    </main>
  );
}
