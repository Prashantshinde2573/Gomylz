import type { Metadata } from "next";
import { DemoHotelTrips } from "@/components/DemoHotelTrips";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = { title: "My Trips | Mylz", robots: { index: false, follow: false } };

export default function MyTripsPage() {
  return <><Nav solid /><DemoHotelTrips /></>;
}
