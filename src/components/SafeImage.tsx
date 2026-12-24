import { useState } from "react";
import { Icon } from "./Icon";

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackIcon?: string;
  fallbackLabel?: string;
  fallbackClassName?: string;
}

export function SafeImage({
  src,
  alt,
  className = "",
  fallbackIcon = "image",
  fallbackLabel,
  fallbackClassName = "bg-surface-variant text-on-surface-variant",
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-1.5 text-center p-3 ${fallbackClassName} ${className}`}
      >
        <Icon name={fallbackIcon} className="text-[28px] opacity-70" />
        {fallbackLabel && (
          <span className="text-label-sm font-medium opacity-80">{fallbackLabel}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
