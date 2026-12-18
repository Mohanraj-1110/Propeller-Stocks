import { useState } from "react";
import { Package } from "lucide-react";

export default function ImageWithFallback({
  src,
  alt = "Product image",
  className = "h-10 w-10 rounded-lg",
  iconClassName = "h-5 w-5",
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const hasError = !src || failedSrc === src;

  if (hasError) {
    return (
      <div
        className={`flex aspect-square max-w-full shrink-0 items-center justify-center border border-slate-200 bg-slate-100 text-slate-400 ${className}`}
        title={alt}
      >
        <Package className={iconClassName} />
      </div>
    );
  }

  return (
    <div
      className={`aspect-square max-w-full shrink-0 overflow-hidden border border-slate-200 bg-white ${className}`}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(src)}
        className="h-full w-full object-contain p-0.5"
      />
    </div>
  );
}
