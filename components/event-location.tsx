import Image from "next/image";
import { MapPin } from "lucide-react";
import { parseGoogleMapsUrl } from "@/lib/event-location";

export function EventLocation({ venue, googleMapsUrl, className = "" }: {
  venue?: string | null;
  googleMapsUrl?: string | null;
  className?: string;
}) {
  const location = venue?.trim();
  const mapUrl = parseGoogleMapsUrl(googleMapsUrl);
  if (!location && !mapUrl) return null;

  return <div className={`event-location${className ? ` ${className}` : ""}`}>
    {location && <span className="event-location-name"><MapPin size={15} aria-hidden="true" />{location}</span>}
    {mapUrl && <a className="event-location-map" href={mapUrl} target="_blank" rel="noreferrer noopener">
      <Image src="/google-maps-icon.png" alt="Google Maps" width={16} height={16} />
      <span>View in Google Maps</span>
    </a>}
  </div>;
}
