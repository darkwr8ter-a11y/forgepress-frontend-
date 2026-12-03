"use client";

import React, { useState } from "react";
import { CreditCard, Lock, ShieldCheck, X, CheckCircle2, AlertCircle } from "lucide-react";
import { ClientPricingBreakdown, formatMoney } from "@/lib/pricingClient";
import { OrderRecord } from "@/lib/types";
import { apiFetch } from "@/lib/api";

interface CheckoutModalProps {
  open: boolean;
  order: OrderRecord | null;
  pricing: ClientPricingBreakdown;
  productName: string;
  onClose: () => void;
  onPaid: (order: OrderRecord) => void;
}

export function CheckoutModal({
  open,
  order,
  pricing,
  productName,
  onClose,
  onPaid,
}: CheckoutModalProps) {
  const [cardNumber, setCardNumber] = useState("4242 4242 4242 4242");
  const [expiry, setExpiry] = useState("12 / 29");
  const [cvc, setCvc] = useState("424");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open || !order) return null;

  async function handleConfirmPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ order: OrderRecord }>(
        `/api/v1/orders/${order.id}/pay`,
        { method: "POST", body: JSON.stringify({}) },
        true
      );
      onPaid(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment confirmation failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-paper-300 bg-paper-50 shadow-elevated">
        {/* Header */}
        <div className="flex items-center justify-between bg-forest-950 px-6 py-4 text-paper-50">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-signal-500">
              TRANSACTIONAL PER-ORDER CHECKOUT
            </span>
            <h3 className="font-display text-lg font-bold text-white">
              Order {order.order_number}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-paper-300 hover:bg-forest-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleConfirmPayment} className="p-6">
          {/* Order summary */}
          <div className="rounded-xl border border-paper-300 bg-paper-100 p-4 text-sm">
            <div className="flex justify-between font-semibold text-ink-950">
              <span>{productName}</span>
              <span className="font-mono">{pricing.quantity.toLocaleString()} units</span>
            </div>
            <div className="mt-1 font-mono text-xs text-ink-500">
              {pricing.widthMm} × {pricing.heightMm}mm · {pricing.materialName}
            </div>

            <div className="mt-3 space-y-1 border-t border-paper-300 pt-3 font-mono text-xs">
              <div className="flex justify-between text-ink-600">
                <span>Subtotal (ex VAT)</span>
                <span>{formatMoney(pricing.subtotalExVat)}</span>
              </div>
              {pricing.discountPct > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Volume Discount (-{pricing.discountPct}%)</span>
                  <span>-{formatMoney(pricing.discountSavingsExVat)}</span>
                </div>
              )}
              <div className="flex justify-between text-ink-600">
                <span>VAT ({Math.round(pricing.vatRate * 100)}%)</span>
                <span>{formatMoney(pricing.vatAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-paper-300 pt-2 text-base font-bold text-ink-950">
                <span>Total Due (inc VAT)</span>
                <span className="text-signal-600">{formatMoney(pricing.totalIncVat)}</span>
              </div>
            </div>
          </div>

          {/* Stripe Test Mode Card Capture */}
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-800">
                <CreditCard className="h-4 w-4 text-forest-800" />
                Stripe PCI-Compliant Test Checkout
              </span>
              <span className="rounded bg-forest-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-forest-900">
                TEST MODE
              </span>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-ink-600">Card Number</label>
              <input
                type="text"
                required
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-paper-300 bg-white px-3 py-2 font-mono text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-ink-600">Expiry</label>
                <input
                  type="text"
                  required
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-paper-300 bg-white px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-ink-600">CVC</label>
                <input
                  type="text"
                  required
                  value={cvc}
                  onChange={(e) => setCvc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-paper-300 bg-white px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-signal-500 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-signal-600 disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {submitting
              ? "Capturing Payment & Creating Proof v1..."
              : `Pay ${formatMoney(pricing.totalIncVat)} & Create Proof v1`}
          </button>

          <div className="mt-3 flex items-center justify-center gap-4 font-mono text-[10px] text-ink-500">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-forest-800" /> No recurring billing
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-forest-800" /> Xero-ready invoice
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}

