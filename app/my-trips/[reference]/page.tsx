import type { Metadata } from "next";
import { DemoHotelTrips } from "@/components/DemoHotelTrips";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = { title: "Booking details | Mylz", robots: { index: false, follow: false } };

export default async function TripPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  return <><Nav solid /><DemoHotelTrips key={reference} reference={reference} /></>;
}
