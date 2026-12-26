import type { EventState } from "@/backend/state";
import { club, host, kind, nameLine } from "@/frontend/content";
import { SITE_URL } from "@/frontend/site";

/** The event described for search engines (schema.org). Dates and venue come from the main site, as on the page. */
export function EventData({ state, clubUrl }: { state: EventState; clubUrl: string }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: state.title,
    description: `${nameLine} ${kind} at ${host.institution}.`,
    url: SITE_URL,
    image: [`${SITE_URL}/share.jpg`],
    startDate: state.startsAt,
    ...(state.endsAt ? { endDate: state.endsAt } : {}),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
    location: [
      {
        "@type": "Place",
        name: state.venue ? `${state.venue}, ${host.institution}` : host.institution,
        address: { "@type": "PostalAddress", streetAddress: "Kattankulathur", addressLocality: "Chennai", addressCountry: "IN" },
      },
      { "@type": "VirtualLocation", url: SITE_URL },
    ],
    organizer: { "@type": "Organization", name: club.name, url: clubUrl },
  };
  // "<" is escaped so that no text from the event can close the script tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
