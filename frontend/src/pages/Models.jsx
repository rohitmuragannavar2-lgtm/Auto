import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Search,
  SlidersHorizontal
} from 'lucide-react';

export const cars = [
  {
    slug: 'toyota-camry',
    make: 'Toyota',
    name: 'Camry',
    category: 'Luxury Vehicles',
    series: 'All Models',
    hp: 208,
    accel: '7.8 sec',
    drive: 'FWD',
    power: 'Hybrid',
    image: 'photo-1621007947382-bb3c3994e3fb',
    desc: 'Refined comfort and everyday efficiency.'
  },
  {
    slug: 'honda-city',
    make: 'Honda',
    name: 'City',
    category: 'Sedan',
    series: 'All Models',
    hp: 119,
    accel: '10.5 sec',
    drive: 'FWD',
    power: 'Petrol',
    image: 'photo-1503376780353-7e6692767b70',
    desc: 'A balanced sedan for confident daily drives.'
  },
  {
    slug: 'hyundai-creta',
    make: 'Hyundai',
    name: 'Creta',
    category: 'SUV',
    series: 'X Series',
    hp: 158,
    accel: '9.5 sec',
    drive: 'FWD',
    power: 'Petrol',
    image: 'photo-1605559424843-9e4c228bf1c2',
    desc: 'Versatile SUV comfort with modern technology.'
  },
  {
    slug: 'kia-seltos',
    make: 'Kia',
    name: 'Seltos',
    category: 'SUV',
    series: 'X Series',
    hp: 158,
    accel: '9.7 sec',
    drive: 'FWD',
    power: 'Petrol',
    image: 'photo-1619767886558-efdc259cde1a',
    desc: 'Bold styling with a connected cabin.'
  },
  {
    slug: 'tata-nexon-ev',
    make: 'Tata',
    name: 'Nexon EV',
    category: 'Electric Vehicles',
    series: 'Electric Vehicles',
    hp: 143,
    accel: '8.9 sec',
    drive: 'FWD',
    power: 'Electric',
    image: 'photo-1593941707882-a5bba14938c7',
    desc: 'Electric mobility for everyday journeys.'
  },
  {
    slug: 'mahindra-xuv700',
    make: 'Mahindra',
    name: 'XUV700',
    category: 'SUV',
    series: 'X Series',
    hp: 197,
    accel: '8.5 sec',
    drive: 'FWD/AWD',
    power: 'Petrol/Diesel',
    image: 'photo-1606664515524-ed2f786a0bd6',
    desc: 'A spacious SUV built for long journeys.'
  },
  {
    slug: 'maruti-grand-vitara',
    make: 'Maruti Suzuki',
    name: 'Grand Vitara',
    category: 'SUV',
    series: 'X Series',
    hp: 114,
    accel: '11.0 sec',
    drive: 'FWD/AWD',
    power: 'Hybrid',
    image: 'photo-1617469767053-d3b523a0b982',
    desc: 'Efficient hybrid versatility.'
  },
  {
    slug: 'volkswagen-virtus',
    make: 'Volkswagen',
    name: 'Virtus',
    category: 'Sedan',
    series: 'All Models',
    hp: 148,
    accel: '8.9 sec',
    drive: 'FWD',
    power: 'Petrol',
    image: 'photo-1617814076367-b759c7d7e738',
    desc: 'Precise handling and confident design.'
  },
  {
    slug: 'skoda-kushaq',
    make: 'Skoda',
    name: 'Kushaq',
    category: 'SUV',
    series: 'X Series',
    hp: 148,
    accel: '8.6 sec',
    drive: 'FWD',
    power: 'Petrol',
    image: 'photo-1609521263047-f8f205293f24',
    desc: 'European-inspired compact SUV character.'
  },
  {
    slug: 'mercedes-c-class',
    make: 'Mercedes-Benz',
    name: 'C-Class',
    category: 'Luxury Vehicles',
    series: 'Luxury Vehicles',
    hp: 201,
    accel: '7.1 sec',
    drive: 'RWD',
    power: 'Petrol',
    image: 'photo-1618843479313-40f8afb4b4d8',
    desc: 'Contemporary luxury and composed performance.'
  }
];

export const photo = (id) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=85`;

const categories = [
  'All Models',
  'SUV',
  'Sedan',
  'Electric Vehicles',
  'Luxury Vehicles'
];

export default function Models() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All Models');

  const filteredCars = useMemo(
    () =>
      cars.filter((car) => {
        const matchesCategory =
          category === 'All Models' || car.category === category;
        const searchableName = `${car.make} ${car.name}`.toLowerCase();
        const matchesQuery = searchableName.includes(query.toLowerCase());

        return matchesCategory && matchesQuery;
      }),
    [query, category]
  );

  function clearFilters() {
    setQuery('');
    setCategory('All Models');
  }

  return (
    <main>
      <section className="page-hero">
        <p className="eyebrow">THE AUTOSPHERE COLLECTION</p>
        <h1>
          Find the car that
          <br />
          <em>moves you.</em>
        </h1>
        <p>
          Explore vehicles across manufacturers, body styles and powertrains.
        </p>
      </section>

      <section className="section models-section">
        <div className="filter-bar">
          <div className="search-box">
            <Search size={17} />
            <input
              aria-label="Search models"
              placeholder="Search manufacturer or model"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          <div className="filter-tabs">
            <SlidersHorizontal size={16} />
            {categories.map((item) => (
              <button
                key={item}
                className={category === item ? 'selected' : ''}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="section-heading">
          <div>
            <p className="eyebrow dark">CURATED FOR EVERY DRIVER</p>
            <h2>
              {filteredCars.length} vehicles <em>to explore.</em>
            </h2>
          </div>
          <span className="muted">SPECIFICATIONS ARE ILLUSTRATIVE</span>
        </div>

        <div className="car-grid">
          {filteredCars.map((car, index) => (
            <Link
              className="car-card model-card"
              to={`/models/${car.slug}`}
              key={car.slug}
            >
              <div className="car-image">
                <img
                  src={photo(car.image)}
                  alt={`${car.make} ${car.name}`}
                  loading="lazy"
                />
                <span>{String(index + 1).padStart(2, '0')}</span>
              </div>
              <div className="car-info">
                <div>
                  <small>
                    {car.make} · {car.category}
                  </small>
                  <h3>{car.name}</h3>
                  <p>
                    {car.hp} hp · {car.accel} · {car.drive}
                  </p>
                </div>
                <span className="circle-arrow">
                  <ArrowUpRight size={18} />
                </span>
              </div>
            </Link>
          ))}
        </div>

        {filteredCars.length === 0 && (
          <div className="empty">
            <b>No matching vehicles</b>
            <span>Try another search or category.</span>
            <button className="outline-btn" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
