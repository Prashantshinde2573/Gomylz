"use client";

const fallback = "/images/booking/stays.webp";

export function DemoHotelPhoto({ src }: { src: string }) {
  return <img src={src || fallback} alt="" onError={event => {
    if (event.currentTarget.getAttribute("src") !== fallback) event.currentTarget.src = fallback;
  }} />;
}
