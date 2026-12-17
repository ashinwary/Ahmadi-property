import Image from "next/image";
import { HeroDrawing } from "./hero-drawing";
import { PropertySearch } from "./property-search";
import { ButtonLink } from "@/components/ui/button";
import { heroPhoto } from "@/config/photos";
import { imageOf } from "@/config/photo-files";
import { placeGroups, serviceArea } from "@/data/places";

export function Hero() {
  return (
    <>
      <section className="on-navy relative isolate overflow-hidden">
        {heroPhoto ? (
          <div className="relative aspect-3/2 lg:absolute lg:inset-0 lg:-z-10 lg:aspect-auto">
            <Image
              src={imageOf(heroPhoto)}
              alt={heroPhoto.alt}
              fill
              preload
              fetchPriority="high"
              sizes="100vw"
              placeholder="blur"
              className="object-cover"
              style={{ objectPosition: heroPhoto.focus }}
            />
          </div>
        ) : (
          <div className="hero-drawing">
            <HeroDrawing />
          </div>
        )}
        <div
          className={`shell flex flex-col justify-end ${heroPhoto ? "pt-10 pb-12 md:pt-14 md:pb-16 lg:min-h-[min(42rem,78svh)] lg:pt-20 lg:pb-14 xl:pt-28 xl:pb-20" : "min-h-[min(42rem,78svh)] pt-20 pb-14 xl:pt-28 xl:pb-20 max-xl:pb-80 max-sm:pb-60"}`}
        >
          <div className={heroPhoto ? "hero-text-shade" : ""}>
            <h1 className="text-display">
              <span className="block">Find Your Place. </span>
              <span className="block">Build Your Future.</span>
            </h1>
            <p className="mt-7 max-w-[46ch] text-lead">
              Discover exceptional real estate opportunities across{" "}
              {serviceArea} with personalized guidance and a smarter approach to
              real estate.
            </p>
            <div className="mt-9 flex flex-wrap gap-4">
              <ButtonLink href="/properties" look="main-on-navy">
                Explore Properties
              </ButtonLink>
              <ButtonLink href="/sell" look="outline-on-navy">
                Sell Your Property
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
      <div className="border-b border-grey bg-white">
        <div className="shell py-6">
          <PropertySearch groups={placeGroups} />
        </div>
      </div>
    </>
  );
}
