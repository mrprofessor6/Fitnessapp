import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Coffee, Package, Plus, ShoppingBag, X, XCircle } from 'lucide-react';
import {
  addOrRestockProduct,
  approveClientOrder,
  recordStoreSale,
  rejectClientOrder,
} from '../services/gymService';
import {
  AppSettings,
  CalendarMode,
  ClientOrder,
  Product,
  ProductCategory,
  SaleRecord,
  UserProfile,
  UserRole,
} from '../types/gym';
import { formatGymDate, formatNPR, todayISO } from '../utils/nepaliDate';
import { formatPaymentMethod } from '../utils/paymentHelpers';

interface StoreInventoryViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  calendarMode: CalendarMode;
  products: Product[];
  sales: SaleRecord[];
  clientOrders: ClientOrder[];
  appSettings: AppSettings;
}

const IMAGE_MAP: Record<string, string> = {
  whey: '/src/assets/images/supplement_whey_tub_1797526317666.jpg',
  belt: '/src/assets/images/gear_lifting_belt_1797526316378.jpg',
};

export const StoreInventoryView: React.FC<StoreInventoryViewProps> = ({
  profile,
  effectiveRole,
  calendarMode,
  products,
  sales,
  clientOrders,
  appSettings,
}) => {
  const isAdmin = effectiveRole === 'admin';
  const [catFilter, setCatFilter] = useState<'all' | ProductCategory>('all');
  const [sellProduct, setSellProduct] = useState<Product | null>(null);
  const [editProduct, setEditProduct] = useState<Product | 'new' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reviewingOrderId, setReviewingOrderId] = useState<string | null>(null);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);

  // Sale state
  const [saleQty, setSaleQty] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [saleDate, setSaleDate] = useState(todayISO());

  // Product form state
  const [pName, setPName] = useState('');
  const [pCat, setPCat] = useState<ProductCategory>('supplement');
  const [pSku, setPSku] = useState('');
  const [pUnitPrice, setPUnitPrice] = useState('');
  const [pCostPrice, setPCostPrice] = useState('');
  const [pStock, setPStock] = useState('');
  const [pThreshold, setPThreshold] = useState('4');
  const [pImageKey, setPImageKey] = useState('whey');

  const visibleProducts = useMemo(() => {
    return products.filter((p) => {
      if (p.category === 'cafe' && !appSettings.cafeEnabled) return false;
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      return true;
    });
  }, [products, catFilter, appSettings.cafeEnabled]);

  const openSellModal = (product: Product) => {
    setSellProduct(product);
    setSaleQty(1);
    setCustomerName('');
    setSaleDate(todayISO());
    setErrorMsg(null);
  };

  const openProductModal = (prod: Product | 'new') => {
    setErrorMsg(null);
    if (prod === 'new') {
      setPName('');
      setPCat('supplement');
      setPSku('SUP-001');
      setPUnitPrice('');
      setPCostPrice('');
      setPStock('10');
      setPThreshold('4');
      setPImageKey('whey');
    } else {
      setPName(prod.name);
      setPCat(prod.category);
      setPSku(prod.sku);
      setPUnitPrice(String(prod.unitPrice));
      setPCostPrice(String(prod.costPrice));
      setPStock(String(prod.stockQty));
      setPThreshold(String(prod.lowStockThreshold));
      setPImageKey(prod.imageKey || (prod.category === 'gear' ? 'belt' : 'whey'));
    }
    setEditProduct(prod);
  };

  const handleConfirmSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellProduct) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await recordStoreSale({
        product: sellProduct,
        quantity: saleQty,
        customerName,
        date: saleDate,
        actor: profile,
      });
      setSellProduct(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete sale.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProduct) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await addOrRestockProduct({
        existingProduct: editProduct === 'new' ? undefined : editProduct,
        name: pName,
        category: pCat,
        sku: pSku,
        unitPrice: Number(pUnitPrice) || 0,
        costPrice: Number(pCostPrice) || 0,
        stockQty: Number(pStock) || 0,
        lowStockThreshold: Number(pThreshold) || 0,
        imageKey: pCat === 'cafe' ? undefined : pImageKey,
      });
      setEditProduct(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save item.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold">Supplements, Gear & Store POS</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live remaining inventory for Protein, Creatine, Belts, Gloves{appSettings.cafeEnabled ? ', and Cafe items' : ''}. Sales automatically credit the logged-in Trainer or Reception Staff.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => openProductModal('new')}
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Inventory Item</span>
          </button>
        )}
      </div>

      {/* Pending Member Store & Cafe Orders */}
      {(() => {
        const pendingOrders = clientOrders.filter(
          (o) =>
            (o.orderType === 'store_order' || o.orderType === 'cafe_order') &&
            o.status === 'pending'
        );
        if (pendingOrders.length === 0 && !orderNotice) return null;
        return (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-900/70 p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-600" />
              <h2 className="font-display text-sm font-bold">
                Pending Store &amp; Cafe Orders ({pendingOrders.length})
              </h2>
            </div>

            {orderNotice && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                <span>{orderNotice}</span>
                <button
                  type="button"
                  onClick={() => setOrderNotice(null)}
                  className="text-xs font-semibold text-cyan-600 hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {pendingOrders.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {pendingOrders.map((order) => {
                  const busy = reviewingOrderId === order.id;
                  return (
                    <div
                      key={order.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">
                          {order.quantity}× {order.itemName}{' '}
                          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                            · {order.orderType === 'cafe_order' ? 'Cafe' : 'Store'} · {order.customerName}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                          {formatNPR(order.totalAmount)} · {formatPaymentMethod(order.paymentMethod)}
                          {order.paymentRef ? ` · Ref: ${order.paymentRef}` : ''} ·{' '}
                          {formatGymDate(order.date, calendarMode)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setOrderNotice(null);
                            setReviewingOrderId(order.id);
                            try {
                              await approveClientOrder(order, profile);
                              setOrderNotice(`Completed ${order.quantity}× ${order.itemName} for ${order.customerName}.`);
                            } catch (err) {
                              setOrderNotice(err instanceof Error ? err.message : 'Unable to approve order.');
                            } finally {
                              setReviewingOrderId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve &amp; Complete</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setOrderNotice(null);
                            setReviewingOrderId(order.id);
                            try {
                              await rejectClientOrder(order, profile, 'Rejected by staff');
                              setOrderNotice(`Rejected order for ${order.customerName}.`);
                            } catch (err) {
                              setOrderNotice(err instanceof Error ? err.message : 'Unable to reject order.');
                            } finally {
                              setReviewingOrderId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 disabled:opacity-50 text-xs font-semibold whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              catFilter === 'all' ? 'bg-cyan-600 text-white' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            All Stock
          </button>
          <button
            type="button"
            onClick={() => setCatFilter('supplement')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              catFilter === 'supplement' ? 'bg-cyan-600 text-white' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Supplements
          </button>
          <button
            type="button"
            onClick={() => setCatFilter('gear')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              catFilter === 'gear' ? 'bg-cyan-600 text-white' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Gym Gear
          </button>
          {appSettings.cafeEnabled && (
            <button
              type="button"
              onClick={() => setCatFilter('cafe')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                catFilter === 'cafe' ? 'bg-cyan-600 text-white' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Coffee className="w-3.5 h-3.5" />
              <span>Cafe POS</span>
            </button>
          )}
        </div>
        {!appSettings.cafeEnabled && (
          <div className="text-xs text-slate-500 dark:text-slate-400">
            V2 Cafe POS is currently switched off by Admin
          </div>
        )}
      </div>

      {/* Product Grid */}
      {visibleProducts.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-14 text-center">
          <Package className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
          <div className="text-sm font-semibold">No products in inventory</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Admin can add supplements, belts, gloves, or load sample gym data from Overview.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleProducts.map((prod) => {
            const imgSrc = prod.imageKey ? IMAGE_MAP[prod.imageKey] : undefined;
            const isLow = prod.stockQty <= prod.lowStockThreshold;
            const outOfStock = prod.stockQty <= 0;

            return (
              <div
                key={prod.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={prod.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-cyan-50 dark:from-slate-800 dark:to-slate-900 text-slate-500 dark:text-slate-400 p-4">
                      {prod.category === 'cafe' ? (
                        <Coffee className="w-10 h-10 mb-2 text-cyan-600" />
                      ) : (
                        <Package className="w-10 h-10 mb-2 text-cyan-600" />
                      )}
                      <span className="text-xs font-medium text-center">{prod.name}</span>
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {prod.category} · <span className="font-mono-num">{prod.sku}</span>
                    </div>
                    <h3 className="font-display text-base font-bold mt-1">{prod.name}</h3>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="font-mono-num text-lg font-bold text-slate-900 dark:text-white">
                        {formatNPR(prod.unitPrice)}
                      </span>
                      <span
                        className={`font-mono-num text-xs font-semibold ${
                          outOfStock
                            ? 'text-rose-600 dark:text-rose-400'
                            : isLow
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {outOfStock ? 'Out of stock' : `${prod.stockQty} remaining`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => openSellModal(prod)}
                      className="flex-1 h-10 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Sell Item</span>
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openProductModal(prod)}
                        className="h-10 px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold transition-colors"
                      >
                        Restock
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sales Ledger */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-base font-bold">Recent Store Sales History</h2>
          <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
            {sales.length} transactions
          </span>
        </div>
        {sales.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No store sales logged yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4">Date ({calendarMode})</th>
                  <th className="py-3 px-4">Buyer</th>
                  <th className="py-3 px-4">Sold By</th>
                  <th className="py-3 px-4 text-right">Qty</th>
                  <th className="py-3 px-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {sales.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-medium">{s.itemName}</td>
                    <td className="py-3 px-4 text-xs font-mono-num text-slate-500 dark:text-slate-400">
                      {formatGymDate(s.date, calendarMode)}
                    </td>
                    <td className="py-3 px-4 text-xs">{s.customerName || 'Walk-in'}</td>
                    <td className="py-3 px-4">
                      <div className="text-xs font-medium">{s.recordedByName}</div>
                      <div className="text-[11px] text-slate-400">
                        {s.recordedByRole === 'trainer' ? 'Trainer · Commission' : s.recordedByRole === 'reception_staff' ? 'Reception · Salaried' : 'Admin'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num">{s.quantity}</td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold text-cyan-600 dark:text-cyan-400">
                      {formatNPR(s.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Sell Modal */}
      {sellProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold">Record Store Sale</h2>
              <button
                type="button"
                onClick={() => setSellProduct(null)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-xs text-rose-600 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleConfirmSale} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-sm">{sellProduct.name}</div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Unit {formatNPR(sellProduct.unitPrice)} · {sellProduct.stockQty} in stock
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    max={sellProduct.stockQty}
                    required
                    value={saleQty}
                    onChange={(e) => setSaleQty(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Date ({formatGymDate(saleDate, calendarMode)})
                  </label>
                  <input
                    type="date"
                    required
                    value={saleDate}
                    onChange={(e) => setSaleDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Customer / Member Name (optional)</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in or member name"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>

              <div className="p-3 rounded-xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800 flex items-center justify-between text-xs">
                <span>Sold by {profile.displayName}</span>
                <span className="font-mono-num text-sm font-bold text-cyan-700 dark:text-cyan-300">
                  Total: {formatNPR(saleQty * sellProduct.unitPrice)}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSellProduct(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
                >
                  {submitting ? 'Processing...' : 'Complete Sale'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add/Restock Modal */}
      {editProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold">
                {editProduct === 'new' ? 'Add Store Product' : 'Update / Restock Item'}
              </h2>
              <button
                type="button"
                onClick={() => setEditProduct(null)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Item Name</label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="e.g., Gold Whey Protein 2kg"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <select
                    value={pCat}
                    onChange={(e) => {
                      const c = e.target.value as ProductCategory;
                      setPCat(c);
                      setPImageKey(c === 'gear' ? 'belt' : 'whey');
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    <option value="supplement">Supplement</option>
                    <option value="gear">Gym Gear</option>
                    <option value="cafe">Cafe Menu (V2)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">SKU</label>
                  <input
                    type="text"
                    required
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Selling Price (NPR)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={pUnitPrice}
                    onChange={(e) => setPUnitPrice(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Cost Price (NPR)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={pCostPrice}
                    onChange={(e) => setPCostPrice(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Stock Qty</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Low Stock Alert At</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={pThreshold}
                    onChange={(e) => setPThreshold(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditProduct(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
                >
                  {submitting ? 'Saving...' : 'Save Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
