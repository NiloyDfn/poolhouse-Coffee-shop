import { money } from '../../lib/utils.js'

/**
 * Step 1, right column: the running order with quantity controls.
 */
export default function CartPanel({ lines, total, onIncrement, onDecrement, onRemove, onContinue }) {
  const empty = lines.length === 0

  return (
    <aside className="order-cart-col" aria-label="Your order">
      <h3>Your order</h3>

      {empty ? (
        <p className="cart-empty">
          Nothing here yet. Add something from the menu and it will show up in your order.
        </p>
      ) : (
        <div>
          {lines.map(({ item, qty }) => (
            <div className="cart-line" key={item.id}>
              <div className="cl-main">
                <div className="cl-name">{item.name}</div>
                <div className="cl-price">{money(item.price)} each</div>
                <button className="cl-remove" type="button" onClick={() => onRemove(item.id)}>
                  Remove
                </button>
              </div>
              <div className="qty">
                <button
                  type="button"
                  aria-label={`Decrease ${item.name}`}
                  onClick={() => onDecrement(item.id)}
                >
                  −
                </button>
                <span aria-label={`Quantity of ${item.name}`}>{qty}</span>
                <button
                  type="button"
                  aria-label={`Increase ${item.name}`}
                  onClick={() => onIncrement(item.id)}
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="cart-summary">
        <div className="cart-row">
          <span>Subtotal</span>
          <span>{money(total)}</span>
        </div>
        <div className="cart-row total">
          <span>Total</span>
          <span>{money(total)}</span>
        </div>
        <p className="cart-note">Prices in AUD, inclusive of GST. Pay at the counter when you collect.</p>
        <button className="order-next" type="button" disabled={empty} onClick={onContinue}>
          Continue to details
        </button>
      </div>
    </aside>
  )
}
