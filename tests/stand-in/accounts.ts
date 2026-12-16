/**
 * Test logins for the Supabase stand-in. They exist only inside the stand-in, on this computer, while tests run.
 * The password is a test value and is not used anywhere else.
 */
export const standInPassword = "stand-in only: copper kettle orchard";

export const accounts = {
  owner: { id: "10000000-0000-4000-8000-000000000001", email: "owner@example.test", name: "Olivia Owner", role: "owner", active: true, secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" },
  staff: { id: "10000000-0000-4000-8000-000000000002", email: "staff@example.test", name: "Sam Staff", role: "staff", active: true, secret: "KRSXG5CTMVRXEZLUKRSXG5CTMVRXEZLU" },
  newcomer: { id: "10000000-0000-4000-8000-000000000003", email: "newcomer@example.test", name: "Nia Newcomer", role: "staff", active: true, secret: null },
  former: { id: "10000000-0000-4000-8000-000000000004", email: "former@example.test", name: "Felix Former", role: "staff", active: false, secret: "MFRGGZDFMZTWQ2LKMFRGGZDFMZTWQ2LK" },
  stranger: { id: "10000000-0000-4000-8000-000000000005", email: "stranger@example.test", name: null, role: null, active: false, secret: null },
} as const;

export const standIn = {
  port: 54399,
  url: "http://127.0.0.1:54399",
  publishableKey: "sb_publishable_stand_in_only",
  secretKey: "sb_secret_stand_in_only",
};
