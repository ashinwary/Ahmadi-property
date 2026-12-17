import { StructuredData } from "@/components/site/structured-data";
import { business } from "@/features/seo/structured-data";
import type { Metadata } from "next";
import { Hero } from "@/components/home/hero";
import { serviceArea } from "@/data/places";
import {
  AiAdvisor, Consultation, ContactAndNewsletter, DiscoverDurham, ExploreAreas, FeaturedProperties, FindYourHome,
  MeetTheAgent, SellYourProperty, Testimonials, WhyChoose,
} from "@/components/home/sections";

export const metadata: Metadata = {
  description: `Homes for sale and real estate guidance across ${serviceArea}.`,
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <StructuredData data={[business()]} />
      <Hero />
      <FeaturedProperties />
      <DiscoverDurham />
      <ExploreAreas />
      <FindYourHome />
      <SellYourProperty />
      <WhyChoose />
      <MeetTheAgent />
      <AiAdvisor />
      <Testimonials />
      <Consultation />
      <ContactAndNewsletter />
    </>
  );
}
