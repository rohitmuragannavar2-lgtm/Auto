import { useState } from 'react';
import { Check, Minus, Plus, Search, ShieldCheck, ShoppingBag } from 'lucide-react';

export default function PartsCatalogSelector({
  catalog = [],
  selectedItems = [],
  onChange
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');

  const categories = ['ALL', 'PART', 'CONSUMABLE', 'LABOUR'];

  const filtered = catalog.filter((item) => {
    const matchesCat = category === 'ALL' || String(item.category).toUpperCase() === category;
    const text = `${item.itemName} ${item.description || ''} ${item.make || ''}`.toLowerCase();
    const matchesSearch = text.includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const getQty = (id) => {
    const found = selectedItems.find((x) => x.catalogItemId === id);
    return found ? found.quantity : 0;
  };

  function toggleItem(item) {
    const existing = selectedItems.find((x) => x.catalogItemId === item.id);
    if (existing) {
      onChange(selectedItems.filter((x) => x.catalogItemId !== item.id));
    } else {
      onChange([
        ...selectedItems,
        {
          catalogItemId: item.id,
          itemName: item.itemName,
          category: item.category,
          unitPrice: Number(item.unitPrice),
          warrantyDays: Number(item.warrantyDays || 0),
          warrantyKm: item.warrantyKm,
          imageUrl: item.imageUrl,
          quantity: 1
        }
      ]);
    }
  }

  function updateQty(item, delta) {
    const existing = selectedItems.find((x) => x.catalogItemId === item.id);
    if (!existing && delta > 0) {
      toggleItem(item);
      return;
    }
    if (!existing) return;
    const nextQty = existing.quantity + delta;
    if (nextQty <= 0) {
      onChange(selectedItems.filter((x) => x.catalogItemId !== item.id));
    } else {
      onChange(
        selectedItems.map((x) =>
          x.catalogItemId === item.id ? { ...x, quantity: nextQty } : x
        )
      );
    }
  }

  const totalEstimate = selectedItems.reduce(
    (sum, item) => sum + Number(item.unitPrice) * Number(item.quantity),
    0
  );

  return (
    <div className="parts-selector">
      <div className="parts-toolbar">
        <div className="search-box">
          <Search size={15} />
          <input
            type="text"
            placeholder="Search tyre, battery, brake pads, oil..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="filter-tabs">
          {categories.map((cat) => (
            <button
              type="button"
              key={cat}
              className={category === cat ? 'selected' : ''}
              onClick={() => setCategory(cat)}
            >
              {cat === 'ALL' ? 'All items' : cat}
            </button>
          ))}
        </div>
      </div>

      <div className="parts-grid">
        {filtered.map((item) => {
          const qty = getQty(item.id);
          const selected = qty > 0;
          const warrantyMonths = item.warrantyDays ? Math.round(item.warrantyDays / 30) : 0;

          return (
            <div
              key={item.id}
              className={`part-card ${selected ? 'selected' : ''}`}
            >
              <button
                type="button"
                className="part-image-btn"
                onClick={() => toggleItem(item)}
                title="Click image to add or remove part"
              >
                <img
                  src={item.imageUrl || '/parts/periodic-service.svg'}
                  alt={item.itemName}
                />
                <span className="part-cat-pill">{item.category}</span>
                {selected && (
                  <span className="part-selected-badge">
                    <Check size={13} /> Added ({qty})
                  </span>
                )}
              </button>

              <div className="part-body">
                <h4 onClick={() => toggleItem(item)}>{item.itemName}</h4>
                <p className="part-desc">{item.description || 'OEM grade workshop component'}</p>

                <div className="part-warranty-note">
                  <ShieldCheck size={13} />
                  {item.warrantyDays > 0 ? (
                    <span>
                      {warrantyMonths >= 12
                        ? `${Math.round(warrantyMonths / 12)} yr`
                        : `${warrantyMonths} mo`}{' '}
                      warranty ({item.warrantyDays} days
                      {item.warrantyKm ? ` / ${Number(item.warrantyKm).toLocaleString('en-IN')} km` : ''})
                      — starts on attachment
                    </span>
                  ) : (
                    <span>Standard service inspection</span>
                  )}
                </div>

                <div className="part-footer">
                  <strong className="part-price">
                    ₹{Number(item.unitPrice).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </strong>

                  {selected ? (
                    <div className="qty-stepper">
                      <button type="button" onClick={() => updateQty(item, -1)} aria-label="Decrease quantity">
                        <Minus size={13} />
                      </button>
                      <span>{qty}</span>
                      <button type="button" onClick={() => updateQty(item, 1)} aria-label="Increase quantity">
                        <Plus size={13} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="part-add-btn"
                      onClick={() => toggleItem(item)}
                    >
                      <Plus size={13} /> Add
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {selectedItems.length > 0 && (
        <div className="parts-summary-bar">
          <div>
            <ShoppingBag size={18} />
            <div>
              <b>{selectedItems.reduce((s, i) => s + i.quantity, 0)} item(s) selected</b>
              <small>
                {selectedItems.map((i) => `${i.itemName} ×${i.quantity}`).join(' · ')}
              </small>
            </div>
          </div>
          <div className="parts-summary-total">
            <span>Estimated Total</span>
            <strong>₹{totalEstimate.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
          </div>
        </div>
      )}
    </div>
  );
}
