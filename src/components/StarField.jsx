import { useMemo } from "react";

export default function StarField({ count = 70, className = "" }) {
  const stars = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: (i * 47.37 + 11) % 100,
        top: (i * 29.13 + 7) % 100,
        size: i % 9 === 0 ? 2 : 1,
        opacity: 0.25 + ((i * 19) % 55) / 100,
        delay: (i % 12) * 0.18,
      })),
    [count],
  );

  return (
    <div className={`star-field ${className}`} aria-hidden="true">
      {stars.map((star) => (
        <i
          key={star.id}
          style={{
            left: `${star.left}%`,
            top: `${star.top}%`,
            width: star.size,
            height: star.size,
            opacity: star.opacity,
            animationDelay: `${star.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
