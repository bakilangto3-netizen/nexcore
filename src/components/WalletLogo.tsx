"use client";

export type WalletBrand = "GCash" | "PayMaya" | "Maya" | "PayPal";

export default function WalletLogo({ brand }: { brand: WalletBrand }) {
  return (
    <span className={"wallet-brand-icon wallet-brand-" + brand.toLowerCase()} role="img" aria-label={brand + " logo"}>
      <svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true">
        {brand === "GCash" && <>
          <path d="M20 4.8a15.2 15.2 0 1 0 0 30.4 15.2 15.2 0 0 0 0-30.4Z" fill="#0878F9"/>
          <path d="M27.9 15.2a9.3 9.3 0 1 0-1.1 10.2h-7.3v-4.1h11.1v2.1a13.2 13.2 0 1 1 1-11.1l-3.7 1.6Z" fill="#fff"/>
          <path d="M23.9 21.1h5.2v4.1h-5.2z" fill="#0878F9"/>
        </>}
        {brand === "PayMaya" && <>
          <path d="M8 5h13.2c8.1 0 12.1 4.1 10.5 11.1-1.3 5.8-5.4 8.8-12.2 8.8h-5.1L12.5 35H5.2L8 5Z" fill="#12A67A"/>
          <path d="M15.5 11.2h5.2c3.1 0 4.5 1.4 3.9 4.2-.5 2.5-2.2 3.7-5.2 3.7h-5l1.1-7.9Z" fill="#fff"/>
        </>}
        {brand === "Maya" && <>
          <path d="M5 31V9h6.1l8.9 11 8.9-11H35v22h-6.6V19.5L20 30l-8.4-10.5V31H5Z" fill="#00A58E"/>
          <path d="M5 9h6.1l8.9 11 8.9-11H35" fill="none" stroke="#73D9B8" strokeWidth="1.3" opacity=".8"/>
        </>}
        {brand === "PayPal" && <>
          <path d="M13.1 5.4h11.5c7 0 10.2 3.6 8.8 9.8-1.2 5.2-4.9 7.8-10.8 7.8h-5.2L15.7 34H8.3l4.8-28.6Z" fill="#009CDE"/>
          <path d="M9.7 8.4h11.5c7 0 10.2 3.6 8.8 9.8-1.2 5.2-4.9 7.8-10.8 7.8H14L12.3 37H5L9.7 8.4Z" fill="#003087" opacity=".94"/>
        </>}
      </svg>
    </span>
  );
}
