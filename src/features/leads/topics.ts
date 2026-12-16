/**
 * What a message or consultation can be about. Kept apart from the form checks, so the forms in the browser can use
 * these lists without loading the checking library, and the server can read them too (an import from a
 * "use client" file is only a reference on the server).
 */
export const topics = {
  general: "A general question", buyer: "Buying", seller: "Selling", rental: "Renting",
  viewing: "Arranging a viewing", property: "A question about a home",
} as const;
export type Topic = keyof typeof topics;

export const consultationTopics = {
  buying: "Buying a home", selling: "Selling a home (valuation consultation)", renting: "Renting", unsure: "Not sure yet",
} as const;
export type ConsultationTopic = keyof typeof consultationTopics;
