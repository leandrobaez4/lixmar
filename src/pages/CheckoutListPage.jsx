import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  fetchPublicCart,
  removePublicCartItem,
  updatePublicCartItem,
} from '@/cart/publicCart'
import { DEFAULT_PRODUCT_IMAGE, useDefaultProductImage } from '@/catalog/productImage'
import '@/scss/pages/CheckoutListPage.scss'

function productImage(item) {
  const image = item.product?.image
  if (typeof image === 'string' && image.trim()) return image

  return image?.thumbnail_url || image?.url || DEFAULT_PRODUCT_IMAGE
}

function hasFreeShipping(item) {
  return ['free', 'free_tomorrow'].includes(item.product?.shipping)
}

function CartItem({ item, busy, formatPrice, onQuantityChange, onRemove }) {
  const title = item.product?.title || 'Producto ' + item.product_id

  return (
    <li className={'lixmar-cart__item' + (!item.is_available ? ' lixmar-cart__item--unavailable' : '')}>
      <div className="lixmar-cart__image">
        <img
          src={productImage(item)}
          alt={title}
          loading="lazy"
          onError={useDefaultProductImage}
        />
      </div>

      <div className="lixmar-cart__item-info">
        <p className="lixmar-cart__product-title">{title}</p>
        <p className="lixmar-cart__product-price">{formatPrice(item.unit_price, item.currency)}</p>
        <p className="lixmar-cart__shipping">
          {hasFreeShipping(item) ? 'Envío gratis' : 'Envío a coordinar'}
        </p>

        <div className="lixmar-cart__quantity" aria-label={'Cantidad de ' + title}>
          <button
            type="button"
            aria-label={'Restar una unidad de ' + title}
            disabled={busy || item.quantity <= 1}
            onClick={() => onQuantityChange(item.quantity - 1)}
          >
            −
          </button>
          <span aria-live="polite">{item.quantity}</span>
          <button
            type="button"
            aria-label={'Agregar una unidad de ' + title}
            disabled={busy || item.quantity >= 9999}
            onClick={() => onQuantityChange(item.quantity + 1)}
          >
            +
          </button>
        </div>
      </div>

      <button
        type="button"
        className="lixmar-cart__remove"
        disabled={busy}
        aria-label={'Eliminar ' + title}
        onClick={onRemove}
      >
        Eliminar
      </button>
    </li>
  )
}

export default function CheckoutListPage() {
  const [cart, setCart] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [needsSession, setNeedsSession] = useState(false)
  const [busy, setBusy] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const items = cart?.vendors?.flatMap((vendor) => vendor.items) || []

  useEffect(() => {
    let mounted = true
    setLoading(true)
    setError('')
    setNeedsSession(false)
    fetchPublicCart().then((summary) => {
      if (mounted) setCart(summary)
    }).catch((failure) => {
      if (mounted) {
        setError(failure.message)
        setNeedsSession(failure.code === 'SESSION_REQUIRED')
      }
    }).finally(() => {
      if (mounted) setLoading(false)
    })
    return () => { mounted = false }
  }, [retryCount])

  const mutate = async (operation) => {
    setBusy(true)
    setError('')
    setNeedsSession(false)
    try {
      setCart(await operation())
    } catch (failure) {
      setError(failure.message)
      setNeedsSession(failure.code === 'SESSION_REQUIRED')
    } finally {
      setBusy(false)
    }
  }

  const formatPrice = (amount, currency = cart?.currency || 'ARS') =>
    new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Number(amount) || 0).replace(/\u00a0/g, ' ')

  const shippingIsFree = items.length > 0 && items.every(hasFreeShipping)

  return (
    <main className="lixmar-cart-page">
      <div className="lixmar-cart-page__shell">
        <section className="lixmar-cart" aria-label="Lista de productos" aria-busy={loading || busy}>
          <div className="lixmar-cart__layout">
            <section className="lixmar-cart__items-panel">
              {loading && <p className="lixmar-cart__state" role="status">Cargando carrito…</p>}

              {error && (
                <div className="lixmar-cart__state lixmar-cart__state--error" role="alert">
                  <p>{error}</p>
                  {needsSession
                    ? <Link to="/login">Iniciar sesión</Link>
                    : <button type="button" onClick={() => setRetryCount((count) => count + 1)}>Reintentar</button>}
                </div>
              )}

              {!loading && !error && items.length === 0 && (
                <p className="lixmar-cart__state">Tu carrito está vacío.</p>
              )}

              {!loading && items.length > 0 && (
                <ul className="lixmar-cart__items">
                  {items.map((item) => (
                    <CartItem
                      key={item.id}
                      item={item}
                      busy={busy}
                      formatPrice={formatPrice}
                      onQuantityChange={(quantity) => mutate(() => updatePublicCartItem(item.id, quantity))}
                      onRemove={() => mutate(() => removePublicCartItem(item.id))}
                    />
                  ))}
                </ul>
              )}
            </section>

            {!loading && items.length > 0 && (
              <aside className="lixmar-cart__summary" aria-labelledby="cart-summary-title">
                <h2 id="cart-summary-title">Resumen de compra</h2>

                <div className="lixmar-cart__summary-items">
                  {items.map((item) => (
                    <div className="lixmar-cart__summary-row" key={item.id}>
                      <span title={item.product?.title || ''}>
                        {item.product?.title || 'Producto ' + item.product_id}
                      </span>
                      <span>{formatPrice(item.subtotal, item.currency)}</span>
                    </div>
                  ))}
                </div>

                <div className="lixmar-cart__summary-row">
                  <span>Envío</span>
                  <span>{shippingIsFree ? 'Gratis' : 'A coordinar'}</span>
                </div>

                <div className="lixmar-cart__total">
                  <span>Total</span>
                  <strong>{formatPrice(cart.grand_total)}</strong>
                </div>

                {cart.is_valid ? (
                  <Link to="/checkout" className="lixmar-cart__continue">Continuar compra</Link>
                ) : (
                  <button type="button" className="lixmar-cart__continue" disabled>
                    Continuar compra
                  </button>
                )}
              </aside>
            )}
          </div>

          {!loading && items.length > 0 && !cart.is_valid && (
            <p className="lixmar-cart__availability" role="alert">
              Hay productos sin disponibilidad. Revisá el carrito antes de comprar.
            </p>
          )}
        </section>
      </div>
    </main>
  )
}
