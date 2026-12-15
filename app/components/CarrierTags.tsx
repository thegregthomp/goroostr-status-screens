/**
 * How an order's boxes are coming in: a FedEx / UPS tag next to the order
 * number, with "QR" when the customer used a QR code instead of a printed
 * label. `carriers` comes from the API (OrderCarriers), the same list the
 * receiving station Board shows, and the wording matches the station's tags.
 */
export type OrderCarrier = { carrier: string; method: string };

export function carrierTagText(c: OrderCarrier): string {
  const name = c.carrier === "fedex" ? "FedEx" : c.carrier === "ups" ? "UPS" : c.carrier.toUpperCase();
  if (c.method === "qr") return `${name} · QR`;
  return c.carrier === "ups" ? `${name} · Label` : name;
}

const COLORS: Record<string, string> = {
  fedex: "bg-violet-700 text-white",
  ups: "bg-amber-800 text-amber-50",
};

export default function CarrierTags({ carriers }: { carriers?: OrderCarrier[] | null }) {
  if (!Array.isArray(carriers) || carriers.length === 0) return null;

  return (
    <span className="mr-1 inline-flex gap-1 align-middle">
      {carriers.map((c) => (
        <span
          key={`${c.carrier}-${c.method}`}
          className={`inline-flex items-center whitespace-nowrap rounded px-1.5 text-xs font-bold leading-4 ${COLORS[c.carrier] ?? "bg-gray-600 text-white"}`}
        >
          {carrierTagText(c)}
        </span>
      ))}
    </span>
  );
}
