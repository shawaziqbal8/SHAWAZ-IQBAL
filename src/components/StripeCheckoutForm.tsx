import React, { useState, useEffect } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";

const stripePublishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || "";
const stripePromise = stripePublishableKey
  ? loadStripe(stripePublishableKey)
  : null;

interface CheckoutFormProps {
  onSuccess: (paymentIntentId: string) => void;
  onCancel: () => void;
  amount: number;
}

function CheckoutForm({ amount, onSuccess, onCancel }: CheckoutFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setIsProcessing(true);

    const { error: submitError } = await elements.submit();
    if (submitError) {
      setError(submitError.message || "An error occurred");
      setIsProcessing(false);
      return;
    }

    const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: window.location.href, // Required parameter even if we intercept it
      },
      redirect: "if_required", // Prevents automatic redirect to allow SPA handling
    });

    if (confirmError) {
      setError(confirmError.message || "An error occurred");
    } else if (paymentIntent && paymentIntent.status === "succeeded") {
      onSuccess(paymentIntent.id);
    }
    setIsProcessing(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
        <PaymentElement options={{ layout: "tabs" }} />
      </div>
      {error && (
        <div className="text-red-500 text-xs font-bold bg-red-500/10 p-2 rounded">
          {error}
        </div>
      )}
      <div className="flex justify-between items-center pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="text-slate-400 text-xs hover:underline cursor-pointer"
        >
          Cancel Registration
        </button>
        <button
          disabled={isProcessing || !stripe}
          className="bg-orange-500 hover:bg-orange-600 text-slate-950 font-black text-xs py-3 px-8 rounded-xl transition-all cursor-pointer shadow-md disabled:bg-slate-800 disabled:text-slate-500"
        >
          {isProcessing ? "Processing Secure Payment..." : `Pay Rs. ${amount}`}
        </button>
      </div>
    </form>
  );
}

export function StripePaymentWrapper({
  amount,
  onSuccess,
  onCancel,
}: CheckoutFormProps) {
  const [clientSecret, setClientSecret] = useState<string>("");
  const [loadingError, setLoadingError] = useState<string | null>(null);

  useEffect(() => {
    if (!stripePromise) {
      setLoadingError(
        "Stripe keys are not configured. Check VITE_STRIPE_PUBLISHABLE_KEY.",
      );
      return;
    }
    fetch("/api/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: amount * 100, currency: "pkr" }), // Stripe uses smallest currency unit (paisa)
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setClientSecret(data.clientSecret);
      })
      .catch((err) => {
        setLoadingError(err.message || "Failed to initialize payment.");
      });
  }, [amount]);

  if (loadingError) {
    return (
      <div className="p-4 bg-red-500/10 text-red-500 border border-red-500/20 rounded-xl text-xs font-bold">
        {loadingError}
      </div>
    );
  }

  if (!clientSecret) {
    return (
      <div className="p-4 text-slate-400 text-xs text-center border border-slate-800 border-dashed rounded-xl animate-pulse">
        Initializing secure payment gateway...
      </div>
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        theme: "night",
        appearance: {
          theme: "night",
          variables: {
            colorPrimary: "#f97316",
            colorBackground: "#0f172a",
            colorText: "#cbd5e1",
          },
        },
      }}
    >
      <CheckoutForm amount={amount} onSuccess={onSuccess} onCancel={onCancel} />
    </Elements>
  );
}
