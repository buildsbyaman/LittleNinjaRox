import { ArrowUpRight } from "lucide-react";

export function ArrowButton({
  href,
  children,
  light = false,
}: {
  href: string;
  children: React.ReactNode;
  light?: boolean;
}) {
  return (
    <a className={`pill-button ${light ? "pill-light" : ""}`} href={href}>
      {children}
      <span>
        <ArrowUpRight size={17} />
      </span>
    </a>
  );
}
