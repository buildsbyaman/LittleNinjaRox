import Link from "next/link";

export function Brand({ href = "#top" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="brand"
      aria-label="LittleNinjaRox home"
    >
      <img
        className="brand-mark"
        src="/logo.svg"
        alt=""
        width={34}
        height={34}
      />
      <span>LittleNinjaRox</span>
    </Link>
  );
}
