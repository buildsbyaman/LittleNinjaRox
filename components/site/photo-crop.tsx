export function PhotoCrop({
  image,
  className = "",
  label,
}: {
  image: string;
  className?: string;
  label: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`photo-crop ${className}`}
      style={{ backgroundImage: `url("${image}")` }}
    />
  );
}
