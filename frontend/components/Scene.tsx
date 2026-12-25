/** A photograph behind a section, fading into the page at its top and bottom. Decorative. */
export function Scene({ name, className = "" }: { name: string; className?: string }) {
  return (
    <div className={`scene ${className}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/magic/${name}.webp`} alt="" loading="lazy" decoding="async" />
    </div>
  );
}

/** A rendered 3D object standing in the page. Decorative. */
export function Prop({ name, className = "" }: { name: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/magic/${name}.webp`} alt="" aria-hidden="true" className={`prop prop-${name} ${className}`} loading="lazy" decoding="async" />;
}
