export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_URL?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  ALLOW_PASSWORD_AUTH?: string;
  WAFFO_MERCHANT_ID?: string;
  WAFFO_PRIVATE_KEY?: string;
  WAFFO_STORE_ID?: string;
  WAFFO_PRODUCT_PROFESIONAL?: string;
  WAFFO_PRODUCT_DESPACHO?: string;
  WAFFO_ENVIRONMENT?: string;
  WAFFO_CURRENCY?: string;
  WAFFO_PRICING_VERIFIED?: string;
  WAFFO_CHECKOUT_SPANISH_VERIFIED?: string;
}
