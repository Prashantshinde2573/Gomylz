import type { Metadata } from "next";
import { DemoHotelTrips } from "@/components/DemoHotelTrips";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = { title: "Booking confirmation | Mylz", robots: { index: false, follow: false } };

export default async function ConfirmationPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  return <><Nav solid /><DemoHotelTrips key={reference} reference={reference} confirmation /></>;
}
