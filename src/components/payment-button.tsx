import { useEffect, useRef, useState } from "react";
import { useAction } from "@/lib/actions";
import { startRazorpay, verifyRazorpay } from "@/server/checkout";
import { Alert } from "./store";
type PaymentResult = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type CheckoutInstance = {
  open: () => void;
  close: () => void;
  on: (event: string, handler: () => void) => void;
};
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => CheckoutInstance;
  }
}
let sdk: Promise<void> | null = null;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  sdk ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    const timer = setTimeout(() => {
      s.remove();
      sdk = null;
      reject(
        new Error(
          "Payment form took too long to load. Refresh your order and try again.",
        ),
      );
    }, 12000);
    s.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    s.onerror = () => {
      clearTimeout(timer);
      s.remove();
      sdk = null;
      reject(
        new Error(
          "The payment form could not be loaded. Check your connection.",
        ),
      );
    };
    document.head.append(s);
  });
  return sdk;
}
export function PaymentButton({
  orderId,
  amount,
  onRefresh,
}: {
  orderId: string;
  amount: string;
  onRefresh: () => void;
}) {
  const [agreed, setAgreed] = useState(false);
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const instance = useRef<CheckoutInstance | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      instance.current?.close();
    };
  }, []);
  const verify = useAction(verifyRazorpay, {
    onSuccess: () => {
      setOpened(false);
      onRefresh();
    },
  });
  const start = useAction(startRazorpay, {
    refresh: false,
    onSuccess: async (result) => {
      if (result.paid) {
        onRefresh();
        return;
      }
      try {
        await loadCheckout();
        if (!alive.current) return;
        const Constructor = window.Razorpay;
        if (!Constructor) throw new Error("Payment form unavailable.");
        const r = new Constructor({
          key: result.key,
          order_id: result.providerOrderId,
          amount: result.amount,
          currency: result.currency,
          name: result.name,
          description: "MAC Sport order",
          prefill: result.prefill,
          theme: { color: "#e9660b" },
          retry: { enabled: false },
          modal: {
            ondismiss: () => {
              if (alive.current) {
                setOpened(false);
                onRefresh();
              }
            },
          },
          handler: (response: PaymentResult) => {
            if (alive.current) {
              setOpened(false);
              verify.run({ data: { orderId, ...response } });
            }
          },
        });
        r.on("payment.failed", () => {
          if (alive.current) {
            setError(
              "The payment was not confirmed. Refresh the saved order to check its status before trying again.",
            );
            setOpened(false);
            onRefresh();
          }
        });
        instance.current = r;
        setOpened(true);
        r.open();
      } catch (e) {
        setOpened(false);
        setError(
          e instanceof Error
            ? e.message
            : "The payment form could not be opened.",
        );
        onRefresh();
      }
    },
  });
  return (
    <div>
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={agreed}
          disabled={opened || verify.pending || start.pending}
          onChange={(e) => setAgreed(e.target.checked)}
        />
        <span>
          I accept the{" "}
          <a
            href="/policies/terms"
            target="_blank"
            rel="noreferrer"
            className="prose-link"
          >
            purchase terms
          </a>
          ,{" "}
          <a
            href="/policies/shipping"
            target="_blank"
            rel="noreferrer"
            className="prose-link"
          >
            shipping
          </a>{" "}
          and{" "}
          <a
            href="/policies/returns"
            target="_blank"
            rel="noreferrer"
            className="prose-link"
          >
            return policy
          </a>
          .
        </span>
      </label>
      <button
        className="btn btn-blue wide-button"
        disabled={
          !agreed ||
          !start.ready ||
          start.pending ||
          start.uncertain ||
          verify.pending ||
          verify.uncertain ||
          opened
        }
        onClick={() => {
          setError(null);
          start.run({ data: { orderId, agreed: true } });
        }}
      >
        {verify.pending
          ? "Verifying payment…"
          : opened
            ? "Payment form is open"
            : start.pending
              ? "Preparing secure payment…"
              : `Pay ${amount} with Razorpay`}
      </button>
      <p className="tax-note mt-3">
        UPI, cards and netbanking, as enabled by Razorpay.
      </p>
      <Alert error={error ?? start.error ?? verify.error} />
      {(start.uncertain || verify.uncertain) && (
        <p className="notice-box">
          Your payment outcome is unconfirmed. Refresh this order before taking
          another action.
        </p>
      )}
    </div>
  );
}
