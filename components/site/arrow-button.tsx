import { ArrowUpRight } from "lucide-react";

export function ArrowButton({
  href,
  children,
  light = false,
  external = false,
}: {
  href: string;
  children: React.ReactNode;
  light?: boolean;
  external?: boolean;
}) {
  return (
    <a
      className={`pill-button ${light ? "pill-light" : ""}`}
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
      <span>
        <ArrowUpRight size={17} />
      </span>
    </a>
  );
}
