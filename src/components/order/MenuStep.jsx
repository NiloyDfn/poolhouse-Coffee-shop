import { CATEGORIES, MENU } from '../../data/menu.js'
import { DEMO } from '../../data/site.js'
import { money } from '../../lib/utils.js'

/**
 * Step 1, left column: category tabs and the item list.
 */
export default function MenuStep({ activeCat, onSelectCat, onAdd, listRef }) {
  const items = MENU.filter((item) => item.cat === activeCat)

  return (
    <div className="order-menu-col">
      {DEMO && (
        <p className="demo-note">Sample menu. The prices are placeholders until the cafe confirms them.</p>
      )}
      <div className="order-tabs" role="tablist" aria-label="Menu categories">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            className="order-tab"
            type="button"
            role="tab"
            id={`tab-${cat.id}`}
            aria-selected={activeCat === cat.id}
            aria-controls="menuList"
            tabIndex={activeCat === cat.id ? 0 : -1}
            onClick={() => onSelectCat(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div id="menuList" role="tabpanel" aria-labelledby={`tab-${activeCat}`} ref={listRef}>
        {items.map((item) => (
          <div className="menu-item" key={item.id}>
            <div className="mi-main">
              <div className="mi-name">{item.name}</div>
              <div className="mi-desc">{item.desc}</div>
            </div>
            <div className="mi-price">{money(item.price)}</div>
            <button
              className="mi-add"
              type="button"
              data-add={item.id}
              aria-label={`Add ${item.name} to order`}
              onClick={() => onAdd(item.id)}
            >
              +
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
