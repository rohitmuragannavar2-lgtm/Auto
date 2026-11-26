import {
  ArrowRight,
  BatteryCharging,
  Cpu,
  Gauge,
  ShieldCheck
} from 'lucide-react';
import { Link } from 'react-router-dom';

const innovationItems = [
  {
    icon: Cpu,
    title: 'Connected technology',
    description:
      'Modern vehicle interfaces, driver assistance and connected experiences continue to make driving more intuitive.'
  },
  {
    icon: BatteryCharging,
    title: 'Electric mobility',
    description:
      'Electric and hybrid powertrains are expanding the ways drivers think about efficiency and everyday travel.'
  },
  {
    icon: Gauge,
    title: 'Performance engineering',
    description:
      'Chassis tuning, power delivery and braking systems work together to create a composed driving experience.'
  },
  {
    icon: ShieldCheck,
    title: 'Intelligent safety',
    description:
      'Active and passive safety technologies are designed to help drivers stay aware and protect occupants.'
  }
];

export default function Innovation() {
  return (
    <main>
      <section className="page-hero">
        <p className="eyebrow">THINKING BEYOND THE DRIVE</p>
        <h1>
          Innovation for
          <br />
          <em>what comes next.</em>
        </h1>
        <p>
          Explore the ideas shaping modern mobility, performance and ownership.
        </p>
      </section>

      <section className="section innovation-grid">
        {innovationItems.map(({ icon: Icon, title, description }, index) => (
          <article className="innovation-card" key={title}>
            <span>0{index + 1}</span>
            <Icon size={30} />
            <h2>{title}</h2>
            <p>{description}</p>
          </article>
        ))}
      </section>

      <section className="service-band">
        <div className="service-band-image" />
        <div className="service-band-content">
          <p className="eyebrow">A BETTER OWNERSHIP EXPERIENCE</p>
          <h2>
            Technology is useful
            <br />
            <em>when it works for you.</em>
          </h2>
          <p>
            AutoSphere helps organize vehicle ownership and service activities.
            It does not currently provide live sensor monitoring or AI vehicle
            diagnosis.
          </p>
          <Link className="btn-primary" to="/register">
            Create your account <ArrowRight />
          </Link>
        </div>
      </section>
    </main>
  );
}
