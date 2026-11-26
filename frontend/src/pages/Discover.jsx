import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CarFront,
  Compass,
  Wrench
} from 'lucide-react';

const discoveryCards = [
  {
    icon: CarFront,
    title: 'Explore models',
    description: 'Compare a selection of cars from different manufacturers.',
    link: '/models'
  },
  {
    icon: Compass,
    title: 'Find your vehicle',
    description: 'Keep multiple vehicles together in one owner account.',
    link: '/register'
  },
  {
    icon: Wrench,
    title: 'Service and ownership',
    description: 'Submit service requests and follow progress in your dashboard.',
    link: '/register'
  },
  {
    icon: CalendarDays,
    title: 'Plan a test drive',
    description: 'Choose a model and send a preferred booking date.',
    link: '/test-drive'
  }
];

export default function Discover() {
  return (
    <main>
      <section className="page-hero">
        <p className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</p>
        <h1>
          Discover your
          <br />
          <em>AutoSphere.</em>
        </h1>
        <p>
          From finding a vehicle to caring for the one you own, everything
          starts with a better overview.
        </p>
      </section>

      <section className="section discover-grid">
        {discoveryCards.map(({ icon: Icon, title, description, link }, index) => (
          <article className="discover-card" key={title}>
            <span>0{index + 1}</span>
            <Icon size={32} />
            <h2>{title}</h2>
            <p>{description}</p>
            <Link to={link}>
              Explore <ArrowRight size={16} />
            </Link>
          </article>
        ))}
      </section>
    </main>
  );
}
