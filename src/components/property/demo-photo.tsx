import Image, { type StaticImageData } from "next/image";
import d1 from "@/assets/photos/demo/demo-1.jpg";
import d2 from "@/assets/photos/demo/demo-2.jpg";
import d3 from "@/assets/photos/demo/demo-3.jpg";
import d4 from "@/assets/photos/demo/demo-4.jpg";
import d5 from "@/assets/photos/demo/demo-5.jpg";
import d6 from "@/assets/photos/demo/demo-6.jpg";
import d7 from "@/assets/photos/demo/demo-7.jpg";
import d8 from "@/assets/photos/demo/demo-8.jpg";
import d9 from "@/assets/photos/demo/demo-9.jpg";
import d10 from "@/assets/photos/demo/demo-10.jpg";
import d11 from "@/assets/photos/demo/demo-11.jpg";
import d12 from "@/assets/photos/demo/demo-12.jpg";
import d13 from "@/assets/photos/demo/demo-13.jpg";
import d14 from "@/assets/photos/demo/demo-14.jpg";
import d15 from "@/assets/photos/demo/demo-15.jpg";
import d16 from "@/assets/photos/demo/demo-16.jpg";
import d17 from "@/assets/photos/demo/demo-17.jpg";
import d18 from "@/assets/photos/demo/demo-18.jpg";
import d19 from "@/assets/photos/demo/demo-19.jpg";
import d20 from "@/assets/photos/demo/demo-20.jpg";

/**
 * Stock photographs for the invented demonstration homes (owner, 2026-12-09). Each shows a building of the same kind,
 * never the home itself, and says so. All are free under the Unsplash License. Chosen so that no photograph taken in
 * a town sits on a card in that town; readable house numbers were blurred and a real brokerage's sign was cropped out.
 */
type StockPhoto = { image: StaticImageData; alt: string; photographer: string; page: string };

const photos: Record<string, StockPhoto> = {
  "demo-1": { image: d1, alt: "a bungalow with a timber-frame entrance and stone base", photographer: "Eli Chamoun", page: "VUzbz6L0i0U" },
  "demo-2": { image: d2, alt: "a row of brick townhouses beside a garden path", photographer: "Vincent Yap", page: "KRweJUawwbM" },
  "demo-3": { image: d3, alt: "a glass condominium tower with balconies", photographer: "KENSET", page: "87D4CvrBRMM" },
  "demo-4": { image: d4, alt: "a modern pair of semi-detached brick houses with garages", photographer: "Danielle-Claude Bélanger", page: "3Sgcsad_TQw" },
  "demo-5": { image: d5, alt: "a large house with a sunroom and wooden deck on a lawn", photographer: "Eli Chamoun", page: "nZdFqEaAI0w" },
  "demo-6": { image: d6, alt: "a brick bungalow with a front porch and single garage", photographer: "Dillon Kydd", page: "2keCPb73aQY" },
  "demo-7": { image: d7, alt: "a street of older brick row houses with porches", photographer: "Torsten Tronders", page: "KeNlcK50BSM" },
  "demo-8": { image: d8, alt: "a three-storey house with a covered entrance and double garage", photographer: "Arrhen Fejokwu", page: "IWws4G_uqWo" },
  "demo-9": { image: d9, alt: "a tall condominium building against a blue sky", photographer: "Allen Y", page: "cFHbYYscxaU" },
  "demo-10": { image: d10, alt: "an open field with trees and hills in the distance", photographer: "Perfectus Photography & Design Co.", page: "tnHdbg1wgNw" },
  "demo-11": { image: d11, alt: "a large stone house lit up at dusk behind a wide lawn", photographer: "Daniel Barnes", page: "RKdLlTyjm5g" },
  "demo-12": { image: d12, alt: "an old brick building with shopfronts and bay windows", photographer: "Roger Starnes Sr", page: "c-Jla3Ld2wU" },
  "demo-13": { image: d13, alt: "a brick and stone house with a double garage", photographer: "Dillon Kydd", page: "pvdx8c6Y5BY" },
  "demo-14": { image: d14, alt: "two curved condominium towers", photographer: "Anil Baki Durmus", page: "KCXvTwkAGJo" },
  "demo-15": { image: d15, alt: "a brick house with a wraparound porch and double garage", photographer: "Dillon Kydd", page: "3Ignkeds3w8" },
  "demo-16": { image: d16, alt: "a row of modern townhouses behind trees", photographer: "Ngoc Nguyen Phuong", page: "UgIMFOlA_pk" },
  "demo-17": { image: d17, alt: "a condominium tower with wave-shaped balconies", photographer: "Narciso Arellano", page: "5QKOPCENhUA" },
  "demo-18": { image: d18, alt: "a row of gabled brick houses in evening light", photographer: "Farnaz Kohankhaki", page: "qFcbktAYpgw" },
  "demo-19": { image: d19, alt: "a red-brick house with a red door between round shrubs", photographer: "Ryland Dean", page: "OpYauzpDMUU" },
  "demo-20": { image: d20, alt: "a slim condominium tower with staggered balconies", photographer: "Vitaly Mazur", page: "5UP_7IyRItg" },
};

export const demoPhotoFor = (slug: string): StockPhoto | undefined => photos[slug];

export const stockAlt = (photo: StockPhoto) => `Stock photograph, not this home: ${photo.alt}`;
export const stockCredit = (photo: StockPhoto) =>
  `Stock photograph of a similar building, not this home. Photo: ${photo.photographer} on Unsplash (unsplash.com/photos/${photo.page}).`;

export function DemoPhoto({ photo, size, eager = false }: { photo: StockPhoto; size: "card" | "full"; eager?: boolean }) {
  return (
    <>
      <Image src={photo.image} alt={stockAlt(photo)} fill priority={eager} placeholder="blur" className="object-cover"
        sizes={size === "card" ? "(min-width: 1024px) 40vw, (min-width: 640px) 50vw, 100vw" : "(min-width: 1024px) 66vw, 100vw"} />
      <span className="stock-tag absolute right-0 bottom-0 bg-navy/85 px-2 py-1 text-small text-ivory">Stock photo</span>
    </>
  );
}
