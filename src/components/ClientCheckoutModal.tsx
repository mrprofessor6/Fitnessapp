import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, QrCode, Smartphone, Wallet, X } from 'lucide-react';
import { DEFAULT_MEMBERSHIP_PLANS, submitClientOrder } from '../services/gymService';
import {
  AppSettings,
  ClientOrderType,
  Member,
  MembershipPlan,
  PaymentMethod,
  Product,
  UserProfile,
} from '../types/gym';
import { formatNPR } from '../utils/nepaliDate';
import { CLIENT_PAYMENT_METHODS } from '../utils/paymentHelpers';

interface ClientCheckoutModalProps {
  mode: ClientOrderType;
  profile: UserProfile;
  memberRecord: Member | null;
  membershipPlans: MembershipPlan[];
  initialPlanId?: string;
  product?: Product;
  appSettings: AppSettings;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const ClientCheckoutModal: React.FC<ClientCheckoutModalProps> = ({
  mode,
  profile,
  memberRecord,
  membershipPlans,
  initialPlanId,
  product,
  appSettings,
  onClose,
  onSuccess,
}) => {
  const activePlans = useMemo(() => {
    const source = membershipPlans.length > 0 ? membershipPlans : DEFAULT_MEMBERSHIP_PLANS;
    return source
      .filter((p) => p.isActive)
      .sort((a, b) => a.audience.localeCompare(b.audience) || a.durationMonths - b.durationMonths);
  }, [membershipPlans]);

  const studentPlans = useMemo(() => activePlans.filter((p) => p.audience === 'student'), [activePlans]);
  const regularPlans = useMemo(() => activePlans.filter((p) => p.audience === 'regular'), [activePlans]);

  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    initialPlanId || activePlans[0]?.id || ''
  );
  const [quantity, setQuantity] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('fonepay');
  const [paymentRef, setPaymentRef] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedPlan = useMemo(
    () => activePlans.find((p) => p.id === selectedPlanId) ?? activePlans[0],
    [activePlans, selectedPlanId]
  );

  const maxQty =
    mode === 'store_order' && product ? Math.max(1, product.stockQty) : 20;

  const unitPrice =
    mode === 'renewal' ? selectedPlan?.price ?? 0 : product?.unitPrice ?? 0;
  const totalAmount = mode === 'renewal' ? unitPrice : unitPrice * Math.max(1, quantity);

  const hasWalletDetails =
    Boolean(appSettings.paymentReceiverName) ||
    Boolean(appSettings.fonepayQrUrl) ||
    Boolean(appSettings.fonepayNumber) ||
    Boolean(appSettings.esewaId) ||
    Boolean(appSettings.khaltiId);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  const title =
    mode === 'renewal'
      ? memberRecord
        ? 'Renew Membership Plan'
        : 'Subscribe to Membership Plan'
      : mode === 'cafe_order'
      ? 'Order Cafe Item'
      : 'Buy Supplement / Gear';

  const submitLabel =
    mode === 'renewal'
      ? 'Submit Renewal Request'
      : mode === 'cafe_order'
      ? 'Place Cafe Order'
      : 'Confirm Purchase Order';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (mode === 'renewal' && !selectedPlan) {
      setErrorMsg('Please select a membership plan.');
      return;
    }
    if ((mode === 'store_order' || mode === 'cafe_order') && !product) {
      setErrorMsg('Selected product is unavailable.');
      return;
    }
    if (mode === 'store_order' && product && quantity > product.stockQty) {
      setErrorMsg(`Only ${product.stockQty} available in stock.`);
      return;
    }

    setSubmitting(true);
    try {
      await submitClientOrder({
        actor: profile,
        memberRecord,
        orderType: mode,
        plan: mode === 'renewal' ? (selectedPlan as MembershipPlan) : undefined,
        product: mode !== 'renewal' ? product : undefined,
        quantity: mode === 'renewal' ? 1 : quantity,
        paymentMethod,
        paymentRef,
      });
      setSubmitted(true);
      onSuccess?.(
        mode === 'renewal'
          ? 'Renewal request submitted! Waiting for Admin, Reception, or your Trainer to approve.'
          : `${product?.name ?? 'Item'} order submitted! Staff will verify payment and complete it shortly.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {mode === 'renewal'
                ? memberRecord?.enrolledByRole === 'trainer'
                  ? 'Approved by Admin, Reception, or your enrolling Trainer.'
                  : 'Approved by Admin or Reception Staff after payment check.'
                : 'Pay via Fonepay, eSewa, Khalti, or Cash and submit for confirmation.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-8 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <div className="font-display text-base font-bold">Order Submitted</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                Your {mode === 'renewal' ? 'plan renewal' : mode === 'cafe_order' ? 'cafe order' : 'purchase'} of{' '}
                <strong className="font-mono-num">{formatNPR(totalAmount)}</strong> is pending verification.
                Track its status in your Order &amp; Purchase History below.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            {/* Item / Plan Selection */}
            {mode === 'renewal' ? (
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Select Membership Plan
                </label>
                <select
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {studentPlans.length > 0 && (
                    <optgroup label="Student Plans">
                      {studentPlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.durationMonths}m) — {formatNPR(p.price)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {regularPlans.length > 0 && (
                    <optgroup label="Members & Workers">
                      {regularPlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.durationMonths}m) — {formatNPR(p.price)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                {selectedPlan && (
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Duration: {selectedPlan.durationMonths} month(s)</span>
                    <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                      {formatNPR(selectedPlan.price)}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              product && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{product.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 capitalize font-mono-num">
                      {product.category} · {formatNPR(product.unitPrice)} each
                      {mode === 'store_order' ? ` · ${product.stockQty} left` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="text-xs text-slate-500 dark:text-slate-400">Qty</label>
                    <input
                      type="number"
                      min={1}
                      max={maxQty}
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(Math.max(1, Math.min(maxQty, Number(e.target.value) || 1)))
                      }
                      className="w-16 h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-mono-num text-center"
                    />
                  </div>
                </div>
              )
            )}

            {/* Payment Method Selector */}
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Choose Payment Method
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CLIENT_PAYMENT_METHODS.map((m) => {
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`p-2.5 rounded-xl border text-xs font-semibold transition-colors flex flex-col items-center gap-1 ${
                        active
                          ? 'bg-cyan-50 dark:bg-cyan-950/50 border-cyan-500 text-cyan-700 dark:text-cyan-300'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      {m.id === 'fonepay' ? (
                        <QrCode className="w-4 h-4" />
                      ) : m.id === 'cash' ? (
                        <Wallet className="w-4 h-4" />
                      ) : (
                        <Smartphone className="w-4 h-4" />
                      )}
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Owner QR & Payment Details */}
            {paymentMethod !== 'cash' && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Owner Payment Details
                  </div>
                  {appSettings.paymentReceiverName && (
                    <div className="text-[11px] font-medium text-cyan-700 dark:text-cyan-300">
                      {appSettings.paymentReceiverName}
                    </div>
                  )}
                </div>

                {!hasWalletDetails ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Owner QR and wallet IDs have not been added yet. Ask front desk or your trainer for the payment number, then enter your transaction reference below.
                  </p>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-4 items-center">
                    {appSettings.fonepayQrUrl && (
                      <div className="shrink-0 bg-white p-2 rounded-xl border border-slate-200">
                        <img
                          src={appSettings.fonepayQrUrl}
                          alt="Owner Payment QR"
                          referrerPolicy="no-referrer"
                          className="w-32 h-32 object-contain"
                        />
                        <div className="text-[10px] text-center text-slate-500 mt-1 font-medium">
                          Scan to Pay
                        </div>
                      </div>
                    )}
                    <div className="flex-1 w-full space-y-2 text-xs">
                      {appSettings.fonepayNumber && (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                          <div>
                            <div className="text-[10px] text-slate-500">Fonepay / Merchant</div>
                            <div className="font-mono-num font-bold">{appSettings.fonepayNumber}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy('fonepay', appSettings.fonepayNumber!)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                            title="Copy Fonepay Number"
                          >
                            {copiedKey === 'fonepay' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      )}
                      {appSettings.esewaId && (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                          <div>
                            <div className="text-[10px] text-slate-500">eSewa ID</div>
                            <div className="font-mono-num font-bold">{appSettings.esewaId}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy('esewa', appSettings.esewaId!)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                            title="Copy eSewa ID"
                          >
                            {copiedKey === 'esewa' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      )}
                      {appSettings.khaltiId && (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                          <div>
                            <div className="text-[10px] text-slate-500">Khalti ID</div>
                            <div className="font-mono-num font-bold">{appSettings.khaltiId}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy('khalti', appSettings.khaltiId!)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                            title="Copy Khalti ID"
                          >
                            {copiedKey === 'khalti' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Payment Reference / Note */}
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {paymentMethod === 'cash'
                  ? 'Pickup / Desk Note (optional)'
                  : 'Transaction / Ref ID (recommended)'}
              </label>
              <input
                type="text"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                maxLength={120}
                placeholder={
                  paymentMethod === 'cash'
                    ? 'e.g., Paying at evening session'
                    : 'e.g., Fonepay / eSewa Ref #123456'
                }
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
              />
            </div>

            {/* Total Bar */}
            <div className="p-3.5 rounded-xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-900 flex items-center justify-between">
              <span className="text-xs font-medium text-cyan-800 dark:text-cyan-200">
                Total Payable
              </span>
              <span className="font-mono-num text-lg font-bold text-cyan-700 dark:text-cyan-300">
                {formatNPR(totalAmount)}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap"
              >
                {submitting ? 'Submitting...' : submitLabel}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
