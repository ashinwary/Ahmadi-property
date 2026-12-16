/**
 * Who the website represents. RECO requires the brokerage to be clearly
 * identified wherever the agent advertises. Values in square brackets are
 * placeholders and must be replaced before launch.
 */
export const identity = {
  brand: "Ahmadi Property",
  brandFull: "Ahmadi Property Real Estate",
  positioning: "Your Property. Your Future. Our Commitment.",
  // Supplied by the owner on 2026-12-09. Spelling corrected only; the claims are the owner's and must be provable.
  agentName: "Abdul Qadeer Ahmadi",
  agentTitle: "Real Estate Broker",
  agentBiography:
    "Abdul Qadeer Ahmadi is a dedicated, results-driven real estate professional with over two dozen home sales since 2023 and extensive rental experience. He combines real estate knowledge, e-commerce experience and an entrepreneurial mindset to deliver exceptional client service.",
  brokerageName: "Right At Home Realty Inc.",
  phone: "416-471-0680",
  email: "qadeer.ahmadi425@gmail.com",
  address: "242 King St. E., Unit 1, Oshawa, ON L1H 1C7", // the brokerage office (owner, 2026-12-09)
};

export const isPlaceholder = (value: string) => value.trim() === "" || value.includes("[");

export const missingIdentityFields = () =>
  Object.entries(identity).filter(([, value]) => isPlaceholder(value)).map(([key]) => key);
