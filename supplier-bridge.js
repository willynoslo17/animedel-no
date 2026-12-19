/* Nordic supplier bridge: CJ / Printify / Gelato / Printful catalogs load in parallel and are shown together as one
   storefront grid ("Alle produkter"). Each source is rendered as soon as it arrives; supplier data stays internal. */
(function () {
  "use strict";

  const ENDPOINTS = {
    cj: "/api/cj-products",
    printify: "/api/printify-products",
    gelato: "/api/gelato-products",
    printful: "/api/printful-products"
  };
  /** CJ search keywords → Printify/Gelato/Printful sector keys */
  const POD_QUERY_ALIAS = {
    "phone accessories": "electronics",
    "mobile accessories": "electronics",
    "computer accessories": "electronics",
    "smart home": "electronics",
    "wearable technology": "electronics",
    "wearables": "electronics",
    "educational toys": "toys",
    "montessori toys": "toys",
    "stem toys": "toys",
    "baby toys": "toys",
    "hair care": "beauty",
    "skincare": "beauty",
    "perfume": "beauty",
    "facial": "beauty",
    "cosmetic": "beauty"
  };
  function podQuery(q) {
    const key = String(q || "").toLowerCase();
    return POD_QUERY_ALIAS[key] || key;
  }
  const LOCAL_FILES = {
    cj: "catalog/selected-products.json",
    printify: "catalog/printify-selected.json",
    printifyFallback: "catalog/printify-products.json",
    gelato: "catalog/gelato-products.json",
    printful: "catalog/printful-products.json"
  };
  const ID_BASE = { cj: 10001, printify: 20001, gelato: 30001, printful: 40001 };
  /** A slow supplier endpoint never blocks the grid: after this many ms its local fallback is used instead. */
  const SOURCE_TIMEOUT_MS = 8000;
  /** Gelato (live prices from the Gelato API) loads in the background and may take longer; it never delays readiness. */
  const BACKGROUND_TIMEOUT_MS = 30000;
  const BACKGROUND_SOURCES = ["gelato"];
  /* Owner decision 2026-10-17: only the store's real CJ products are shown; Printify/Gelato/Printful (POD merch) are off. */
  /* 2026-12-08: Willy approved batch 1 (17 EU-printed Printify products). Printify is on for Animedel ONLY, and only for the ids in PRINTIFY_ALLOW. */
  const SOURCE_ORDER = ["cj", "printify"];
  /* Explicit allow-list (batch 1): EU print location only (Germany / Czech Republic). Mugs and any other Printify item stay invisible. */
  const PRINTIFY_ALLOW = new Set(["pfy-suv-animedel-alpaca-alce-1016", "pfy-suv-animedel-alpaca-alce-145-s", "pfy-suv-animedel-alpaca-alce-145-m", "pfy-suv-animedel-alpaca-alce-145-l", "pfy-suv-animedel-alpaca-alce-145-xl", "pfy-suv-animedel-alpaca-alce-441", "pfy-suv-animedel-alpaca-alce-443", "pfy-suv-animedel-alpaca-alce-475", "pfy-suv-animedel-alpaca-alce-476", "pfy-suv-animedel-alpaca-alce-49-s", "pfy-suv-animedel-alpaca-alce-49-m", "pfy-suv-animedel-alpaca-alce-49-l", "pfy-suv-animedel-alpaca-alce-49-xl", "pfy-suv-animedel-alpaca-alce-731", "pfy-suv-animedel-alpaca-alce-77-s", "pfy-suv-animedel-alpaca-alce-77-m", "pfy-suv-animedel-alpaca-alce-77-l", "pfy-suv-animedel-alpaca-alce-77-xl", "pfy-suv-animedel-banderas-escandinavas-1016", "pfy-suv-animedel-banderas-escandinavas-145-s", "pfy-suv-animedel-banderas-escandinavas-145-m", "pfy-suv-animedel-banderas-escandinavas-145-l", "pfy-suv-animedel-banderas-escandinavas-145-xl", "pfy-suv-animedel-banderas-escandinavas-441", "pfy-suv-animedel-banderas-escandinavas-443", "pfy-suv-animedel-banderas-escandinavas-475", "pfy-suv-animedel-banderas-escandinavas-476", "pfy-suv-animedel-banderas-escandinavas-49-s", "pfy-suv-animedel-banderas-escandinavas-49-m", "pfy-suv-animedel-banderas-escandinavas-49-l", "pfy-suv-animedel-banderas-escandinavas-49-xl", "pfy-suv-animedel-banderas-escandinavas-731", "pfy-suv-animedel-banderas-escandinavas-77-s", "pfy-suv-animedel-banderas-escandinavas-77-m", "pfy-suv-animedel-banderas-escandinavas-77-l", "pfy-suv-animedel-banderas-escandinavas-77-xl", "pfy-suv-animedel-navidad-1016", "pfy-suv-animedel-navidad-145-s", "pfy-suv-animedel-navidad-145-m", "pfy-suv-animedel-navidad-145-l", "pfy-suv-animedel-navidad-145-xl", "pfy-suv-animedel-navidad-441", "pfy-suv-animedel-navidad-443", "pfy-suv-animedel-navidad-475", "pfy-suv-animedel-navidad-476", "pfy-suv-animedel-navidad-49-s", "pfy-suv-animedel-navidad-49-m", "pfy-suv-animedel-navidad-49-l", "pfy-suv-animedel-navidad-49-xl", "pfy-suv-animedel-navidad-731", "pfy-suv-animedel-navidad-77-s", "pfy-suv-animedel-navidad-77-m", "pfy-suv-animedel-navidad-77-l", "pfy-suv-animedel-navidad-77-xl", "pfy-suv-animedel-troll-1016", "pfy-suv-animedel-troll-145-s", "pfy-suv-animedel-troll-145-m", "pfy-suv-animedel-troll-145-l", "pfy-suv-animedel-troll-145-xl", "pfy-suv-animedel-troll-441", "pfy-suv-animedel-troll-443", "pfy-suv-animedel-troll-475", "pfy-suv-animedel-troll-476", "pfy-suv-animedel-troll-49-s", "pfy-suv-animedel-troll-49-m", "pfy-suv-animedel-troll-49-l", "pfy-suv-animedel-troll-49-xl", "pfy-suv-animedel-troll-731", "pfy-suv-animedel-troll-77-s", "pfy-suv-animedel-troll-77-m", "pfy-suv-animedel-troll-77-l", "pfy-suv-animedel-troll-77-xl", "pfy-suv-animedel-vicuna-reno-1016", "pfy-suv-animedel-vicuna-reno-145-s", "pfy-suv-animedel-vicuna-reno-145-m", "pfy-suv-animedel-vicuna-reno-145-l", "pfy-suv-animedel-vicuna-reno-145-xl", "pfy-suv-animedel-vicuna-reno-441", "pfy-suv-animedel-vicuna-reno-443", "pfy-suv-animedel-vicuna-reno-475", "pfy-suv-animedel-vicuna-reno-476", "pfy-suv-animedel-vicuna-reno-49-s", "pfy-suv-animedel-vicuna-reno-49-m", "pfy-suv-animedel-vicuna-reno-49-l", "pfy-suv-animedel-vicuna-reno-49-xl", "pfy-suv-animedel-vicuna-reno-731", "pfy-suv-animedel-vicuna-reno-77-s", "pfy-suv-animedel-vicuna-reno-77-m", "pfy-suv-animedel-vicuna-reno-77-l", "pfy-suv-animedel-vicuna-reno-77-xl", "pfy-pet-tote", "pfy-pet-poster-art", "pfy-pet-poster-type", "pfy-pet-journal", "pfy-pet-sticker", "pfy-pet-tee-white-s", "pfy-pet-tee-white-m", "pfy-pet-tee-white-l", "pfy-pet-tee-white-xl", "pfy-pet-hoodie-black-s", "pfy-pet-hoodie-black-m", "pfy-pet-hoodie-black-l", "pfy-pet-hoodie-black-xl", "pfy-pet-crew-sand-s", "pfy-pet-crew-sand-m", "pfy-pet-crew-sand-l", "pfy-pet-crew-sand-xl", "pfy-sg-animedel-d1-145-s", "pfy-sg-animedel-d1-145-m", "pfy-sg-animedel-d1-145-l", "pfy-sg-animedel-d1-145-xl", "pfy-sg-animedel-d2-145-s", "pfy-sg-animedel-d2-145-m", "pfy-sg-animedel-d2-145-l", "pfy-sg-animedel-d2-145-xl", "pfy-sg-animedel-d3-145-s", "pfy-sg-animedel-d3-145-m", "pfy-sg-animedel-d3-145-l", "pfy-sg-animedel-d3-145-xl", "pfy-sg-animedel-d4-145-s", "pfy-sg-animedel-d4-145-m", "pfy-sg-animedel-d4-145-l", "pfy-sg-animedel-d4-145-xl", "pfy-sg-animedel-d5-145-s", "pfy-sg-animedel-d5-145-m", "pfy-sg-animedel-d5-145-l", "pfy-sg-animedel-d5-145-xl", "pfy-sg-animedel-d6-145-s", "pfy-sg-animedel-d6-145-m", "pfy-sg-animedel-d6-145-l", "pfy-sg-animedel-d6-145-xl", "pfy-sg-animedel-d7-145-s", "pfy-sg-animedel-d7-145-m", "pfy-sg-animedel-d7-145-l", "pfy-sg-animedel-d7-145-xl", "pfy-sg-animedel-d8-145-s", "pfy-sg-animedel-d8-145-m", "pfy-sg-animedel-d8-145-l", "pfy-sg-animedel-d8-145-xl", "pfy-sg-animedel-d9-145-s", "pfy-sg-animedel-d9-145-m", "pfy-sg-animedel-d9-145-l", "pfy-sg-animedel-d9-145-xl", "pfy-sg-animedel-d10-145-s", "pfy-sg-animedel-d10-145-m", "pfy-sg-animedel-d10-145-l", "pfy-sg-animedel-d10-145-xl", "pfy-sg-animedel-d11-145-s", "pfy-sg-animedel-d11-145-m", "pfy-sg-animedel-d11-145-l", "pfy-sg-animedel-d11-145-xl", "pfy-sg-animedel-d12-145-s", "pfy-sg-animedel-d12-145-m", "pfy-sg-animedel-d12-145-l", "pfy-sg-animedel-d12-145-xl", "pfy-sg-animedel-d13-145-s", "pfy-sg-animedel-d13-145-m", "pfy-sg-animedel-d13-145-l", "pfy-sg-animedel-d13-145-xl", "pfy-sg-animedel-d14-145-s", "pfy-sg-animedel-d14-145-m", "pfy-sg-animedel-d14-145-l", "pfy-sg-animedel-d14-145-xl", "pfy-sg-animedel-d15-145-s", "pfy-sg-animedel-d15-145-m", "pfy-sg-animedel-d15-145-l", "pfy-sg-animedel-d15-145-xl", "pfy-sg-animedel-d16-145-s", "pfy-sg-animedel-d16-145-m", "pfy-sg-animedel-d16-145-l", "pfy-sg-animedel-d16-145-xl", "pfy-sg-animedel-d17-145-s", "pfy-sg-animedel-d17-145-m", "pfy-sg-animedel-d17-145-l", "pfy-sg-animedel-d17-145-xl", "pfy-sg-animedel-d18-145-s", "pfy-sg-animedel-d18-145-m", "pfy-sg-animedel-d18-145-l", "pfy-sg-animedel-d18-145-xl", "pfy-sg-animedel-d19-145-s", "pfy-sg-animedel-d19-145-m", "pfy-sg-animedel-d19-145-l", "pfy-sg-animedel-d19-145-xl", "pfy-sg-animedel-d20-145-s", "pfy-sg-animedel-d20-145-m", "pfy-sg-animedel-d20-145-l", "pfy-sg-animedel-d20-145-xl", "pfy-sg-animedel-d21-145-s", "pfy-sg-animedel-d21-145-m", "pfy-sg-animedel-d21-145-l", "pfy-sg-animedel-d21-145-xl", "pfy-sg-animedel-d22-145-s", "pfy-sg-animedel-d22-145-m", "pfy-sg-animedel-d22-145-l", "pfy-sg-animedel-d22-145-xl", "pfy-sg-animedel-d23-145-s", "pfy-sg-animedel-d23-145-m", "pfy-sg-animedel-d23-145-l", "pfy-sg-animedel-d23-145-xl", "pfy-sg-animedel-d24-145-s", "pfy-sg-animedel-d24-145-m", "pfy-sg-animedel-d24-145-l", "pfy-sg-animedel-d24-145-xl", "pfy-sg-animedel-d25-145-s", "pfy-sg-animedel-d25-145-m", "pfy-sg-animedel-d25-145-l", "pfy-sg-animedel-d25-145-xl", "pfy-sg-animedel-d26-145-s", "pfy-sg-animedel-d26-145-m", "pfy-sg-animedel-d26-145-l", "pfy-sg-animedel-d26-145-xl", "pfy-sg-animedel-d27-145-s", "pfy-sg-animedel-d27-145-m", "pfy-sg-animedel-d27-145-l", "pfy-sg-animedel-d27-145-xl", "pfy-sg-animedel-d28-145-s", "pfy-sg-animedel-d28-145-m", "pfy-sg-animedel-d28-145-l", "pfy-sg-animedel-d28-145-xl", "pfy-sg-animedel-d29-145-s", "pfy-sg-animedel-d29-145-m", "pfy-sg-animedel-d29-145-l", "pfy-sg-animedel-d29-145-xl", "pfy-sg-animedel-d30-145-s", "pfy-sg-animedel-d30-145-m", "pfy-sg-animedel-d30-145-l", "pfy-sg-animedel-d30-145-xl", "pfy-sg-animedel-d31-145-s", "pfy-sg-animedel-d31-145-m", "pfy-sg-animedel-d31-145-l", "pfy-sg-animedel-d31-145-xl", "pfy-sg-animedel-d32-145-s", "pfy-sg-animedel-d32-145-m", "pfy-sg-animedel-d32-145-l", "pfy-sg-animedel-d32-145-xl", "pfy-sg-animedel-d33-145-s", "pfy-sg-animedel-d33-145-m", "pfy-sg-animedel-d33-145-l", "pfy-sg-animedel-d33-145-xl", "pfy-sg-animedel-d34-145-s", "pfy-sg-animedel-d34-145-m", "pfy-sg-animedel-d34-145-l", "pfy-sg-animedel-d34-145-xl", "pfy-sg-animedel-d35-145-s", "pfy-sg-animedel-d35-145-m", "pfy-sg-animedel-d35-145-l", "pfy-sg-animedel-d35-145-xl", "pfy-sg-animedel-d36-145-s", "pfy-sg-animedel-d36-145-m", "pfy-sg-animedel-d36-145-l", "pfy-sg-animedel-d36-145-xl", "pfy-sg-animedel-d37-145-s", "pfy-sg-animedel-d37-145-m", "pfy-sg-animedel-d37-145-l", "pfy-sg-animedel-d37-145-xl", "pfy-sg-animedel-d38-145-s", "pfy-sg-animedel-d38-145-m", "pfy-sg-animedel-d38-145-l", "pfy-sg-animedel-d38-145-xl", "pfy-sg-animedel-d39-145-s", "pfy-sg-animedel-d39-145-m", "pfy-sg-animedel-d39-145-l", "pfy-sg-animedel-d39-145-xl", "pfy-sg-animedel-d40-145-s", "pfy-sg-animedel-d40-145-m", "pfy-sg-animedel-d40-145-l", "pfy-sg-animedel-d40-145-xl", "pfy-sg-animedel-d41-145-s", "pfy-sg-animedel-d41-145-m", "pfy-sg-animedel-d41-145-l", "pfy-sg-animedel-d41-145-xl", "pfy-sg-animedel-d42-145-s", "pfy-sg-animedel-d42-145-m", "pfy-sg-animedel-d42-145-l", "pfy-sg-animedel-d42-145-xl", "pfy-sg-animedel-d43-145-s", "pfy-sg-animedel-d43-145-m", "pfy-sg-animedel-d43-145-l", "pfy-sg-animedel-d43-145-xl", "pfy-sg-animedel-d44-145-s", "pfy-sg-animedel-d44-145-m", "pfy-sg-animedel-d44-145-l", "pfy-sg-animedel-d44-145-xl", "pfy-sg-animedel-d45-145-s", "pfy-sg-animedel-d45-145-m", "pfy-sg-animedel-d45-145-l", "pfy-sg-animedel-d45-145-xl", "pfy-sg-animedel-d46-145-s", "pfy-sg-animedel-d46-145-m", "pfy-sg-animedel-d46-145-l", "pfy-sg-animedel-d46-145-xl", "pfy-sg-animedel-d47-145-s", "pfy-sg-animedel-d47-145-m", "pfy-sg-animedel-d47-145-l", "pfy-sg-animedel-d47-145-xl", "pfy-sg-animedel-d48-145-s", "pfy-sg-animedel-d48-145-m", "pfy-sg-animedel-d48-145-l", "pfy-sg-animedel-d48-145-xl", "pfy-sg-animedel-d49-145-s", "pfy-sg-animedel-d49-145-m", "pfy-sg-animedel-d49-145-l", "pfy-sg-animedel-d49-145-xl", "pfy-sg-animedel-d50-145-s", "pfy-sg-animedel-d50-145-m", "pfy-sg-animedel-d50-145-l", "pfy-sg-animedel-d50-145-xl", "pfy-sg-animedel-d51-145-s", "pfy-sg-animedel-d51-145-m", "pfy-sg-animedel-d51-145-l", "pfy-sg-animedel-d51-145-xl", "pfy-sg-animedel-d52-145-s", "pfy-sg-animedel-d52-145-m", "pfy-sg-animedel-d52-145-l", "pfy-sg-animedel-d52-145-xl", "pfy-sg-animedel-d53-145-s", "pfy-sg-animedel-d53-145-m", "pfy-sg-animedel-d53-145-l", "pfy-sg-animedel-d53-145-xl", "pfy-sg-animedel-d54-145-s", "pfy-sg-animedel-d54-145-m", "pfy-sg-animedel-d54-145-l", "pfy-sg-animedel-d54-145-xl", "pfy-sg-animedel-d55-145-s", "pfy-sg-animedel-d55-145-m", "pfy-sg-animedel-d55-145-l", "pfy-sg-animedel-d55-145-xl", "pfy-sg-animedel-d56-145-s", "pfy-sg-animedel-d56-145-m", "pfy-sg-animedel-d56-145-l", "pfy-sg-animedel-d56-145-xl", "pfy-sg-animedel-d57-145-s", "pfy-sg-animedel-d57-145-m", "pfy-sg-animedel-d57-145-l", "pfy-sg-animedel-d57-145-xl", "pfy-sg-animedel-d58-145-s", "pfy-sg-animedel-d58-145-m", "pfy-sg-animedel-d58-145-l", "pfy-sg-animedel-d58-145-xl", "pfy-sg-animedel-d59-145-s", "pfy-sg-animedel-d59-145-m", "pfy-sg-animedel-d59-145-l", "pfy-sg-animedel-d59-145-xl", "pfy-sg-animedel-d60-145-s", "pfy-sg-animedel-d60-145-m", "pfy-sg-animedel-d60-145-l", "pfy-sg-animedel-d60-145-xl", "pfy-sg-animedel-d61-145-s", "pfy-sg-animedel-d61-145-m", "pfy-sg-animedel-d61-145-l", "pfy-sg-animedel-d61-145-xl", "pfy-sg-animedel-d62-145-s", "pfy-sg-animedel-d62-145-m", "pfy-sg-animedel-d62-145-l", "pfy-sg-animedel-d62-145-xl", "pfy-sg-animedel-d63-145-s", "pfy-sg-animedel-d63-145-m", "pfy-sg-animedel-d63-145-l", "pfy-sg-animedel-d63-145-xl", "pfy-sg-animedel-d64-145-s", "pfy-sg-animedel-d64-145-m", "pfy-sg-animedel-d64-145-l", "pfy-sg-animedel-d64-145-xl", "pfy-sg-animedel-d65-145-s", "pfy-sg-animedel-d65-145-m", "pfy-sg-animedel-d65-145-l", "pfy-sg-animedel-d65-145-xl", "pfy-sg-animedel-d66-145-s", "pfy-sg-animedel-d66-145-m", "pfy-sg-animedel-d66-145-l", "pfy-sg-animedel-d66-145-xl", "pfy-sg-animedel-d67-145-s", "pfy-sg-animedel-d67-145-m", "pfy-sg-animedel-d67-145-l", "pfy-sg-animedel-d67-145-xl", "pfy-sg-animedel-d68-145-s", "pfy-sg-animedel-d68-145-m", "pfy-sg-animedel-d68-145-l", "pfy-sg-animedel-d68-145-xl", "pfy-sg-animedel-d69-145-s", "pfy-sg-animedel-d69-145-m", "pfy-sg-animedel-d69-145-l", "pfy-sg-animedel-d69-145-xl", "pfy-sg-animedel-d70-145-s", "pfy-sg-animedel-d70-145-m", "pfy-sg-animedel-d70-145-l", "pfy-sg-animedel-d70-145-xl", "pfy-sg-animedel-d71-145-s", "pfy-sg-animedel-d71-145-m", "pfy-sg-animedel-d71-145-l", "pfy-sg-animedel-d71-145-xl", "pfy-sg-animedel-d72-145-s", "pfy-sg-animedel-d72-145-m", "pfy-sg-animedel-d72-145-l", "pfy-sg-animedel-d72-145-xl", "pfy-sg-animedel-d73-145-s", "pfy-sg-animedel-d73-145-m", "pfy-sg-animedel-d73-145-l", "pfy-sg-animedel-d73-145-xl", "pfy-sg-animedel-d74-145-s", "pfy-sg-animedel-d74-145-m", "pfy-sg-animedel-d74-145-l", "pfy-sg-animedel-d74-145-xl", "pfy-sg-animedel-d75-145-s", "pfy-sg-animedel-d75-145-m", "pfy-sg-animedel-d75-145-l", "pfy-sg-animedel-d75-145-xl", "pfy-sg-animedel-nt00-145-s", "pfy-sg-animedel-nt00-145-m", "pfy-sg-animedel-nt00-145-l", "pfy-sg-animedel-nt00-145-xl", "pfy-sg-animedel-nt01-145-s", "pfy-sg-animedel-nt01-145-m", "pfy-sg-animedel-nt01-145-l", "pfy-sg-animedel-nt01-145-xl", "pfy-sg-animedel-nt02-145-s", "pfy-sg-animedel-nt02-145-m", "pfy-sg-animedel-nt02-145-l", "pfy-sg-animedel-nt02-145-xl", "pfy-sg-animedel-nt03-145-s", "pfy-sg-animedel-nt03-145-m", "pfy-sg-animedel-nt03-145-l", "pfy-sg-animedel-nt03-145-xl", "pfy-sg-animedel-nt04-145-s", "pfy-sg-animedel-nt04-145-m", "pfy-sg-animedel-nt04-145-l", "pfy-sg-animedel-nt04-145-xl", "pfy-sg-animedel-nt05-145-s", "pfy-sg-animedel-nt05-145-m", "pfy-sg-animedel-nt05-145-l", "pfy-sg-animedel-nt05-145-xl", "pfy-sg-animedel-nt06-145-s", "pfy-sg-animedel-nt06-145-m", "pfy-sg-animedel-nt06-145-l", "pfy-sg-animedel-nt06-145-xl", "pfy-sg-animedel-nt07-145-s", "pfy-sg-animedel-nt07-145-m", "pfy-sg-animedel-nt07-145-l", "pfy-sg-animedel-nt07-145-xl", "pfy-sg-animedel-nt08-145-s", "pfy-sg-animedel-nt08-145-m", "pfy-sg-animedel-nt08-145-l", "pfy-sg-animedel-nt08-145-xl", "pfy-sg-animedel-nt09-145-s", "pfy-sg-animedel-nt09-145-m", "pfy-sg-animedel-nt09-145-l", "pfy-sg-animedel-nt09-145-xl", "pfy-sg-animedel-nt10-145-s", "pfy-sg-animedel-nt10-145-m", "pfy-sg-animedel-nt10-145-l", "pfy-sg-animedel-nt10-145-xl", "pfy-sg-animedel-nt11-145-s", "pfy-sg-animedel-nt11-145-m", "pfy-sg-animedel-nt11-145-l", "pfy-sg-animedel-nt11-145-xl", "pfy-sg-animedel-nt12-145-s", "pfy-sg-animedel-nt12-145-m", "pfy-sg-animedel-nt12-145-l", "pfy-sg-animedel-nt12-145-xl", "pfy-sg-animedel-nt13-145-s", "pfy-sg-animedel-nt13-145-m", "pfy-sg-animedel-nt13-145-l", "pfy-sg-animedel-nt13-145-xl", "pfy-sg-animedel-nt14-145-s", "pfy-sg-animedel-nt14-145-m", "pfy-sg-animedel-nt14-145-l", "pfy-sg-animedel-nt14-145-xl", "pfy-sg-animedel-nt15-145-s", "pfy-sg-animedel-nt15-145-m", "pfy-sg-animedel-nt15-145-l", "pfy-sg-animedel-nt15-145-xl", "pfy-sg-animedel-nt16-145-s", "pfy-sg-animedel-nt16-145-m", "pfy-sg-animedel-nt16-145-l", "pfy-sg-animedel-nt16-145-xl", "pfy-sg-animedel-nt17-145-s", "pfy-sg-animedel-nt17-145-m", "pfy-sg-animedel-nt17-145-l", "pfy-sg-animedel-nt17-145-xl", "pfy-sg-animedel-nt18-145-s", "pfy-sg-animedel-nt18-145-m", "pfy-sg-animedel-nt18-145-l", "pfy-sg-animedel-nt18-145-xl", "pfy-sg-animedel-nt19-145-s", "pfy-sg-animedel-nt19-145-m", "pfy-sg-animedel-nt19-145-l", "pfy-sg-animedel-nt19-145-xl", "pfy-sg-animedel-nt20-145-s", "pfy-sg-animedel-nt20-145-m", "pfy-sg-animedel-nt20-145-l", "pfy-sg-animedel-nt20-145-xl", "pfy-sg-animedel-nt21-145-s", "pfy-sg-animedel-nt21-145-m", "pfy-sg-animedel-nt21-145-l", "pfy-sg-animedel-nt21-145-xl", "pfy-sg-animedel-nt22-145-s", "pfy-sg-animedel-nt22-145-m", "pfy-sg-animedel-nt22-145-l", "pfy-sg-animedel-nt22-145-xl", "pfy-sg-animedel-nt23-145-s", "pfy-sg-animedel-nt23-145-m", "pfy-sg-animedel-nt23-145-l", "pfy-sg-animedel-nt23-145-xl", "pfy-sg-animedel-nt24-145-s", "pfy-sg-animedel-nt24-145-m", "pfy-sg-animedel-nt24-145-l", "pfy-sg-animedel-nt24-145-xl", "pfy-sg-animedel-nt25-145-s", "pfy-sg-animedel-nt25-145-m", "pfy-sg-animedel-nt25-145-l", "pfy-sg-animedel-nt25-145-xl", "pfy-sg-animedel-nt26-145-s", "pfy-sg-animedel-nt26-145-m", "pfy-sg-animedel-nt26-145-l", "pfy-sg-animedel-nt26-145-xl", "pfy-sg-animedel-nt27-145-s", "pfy-sg-animedel-nt27-145-m", "pfy-sg-animedel-nt27-145-l", "pfy-sg-animedel-nt27-145-xl", "pfy-sg-animedel-nt28-145-s", "pfy-sg-animedel-nt28-145-m", "pfy-sg-animedel-nt28-145-l", "pfy-sg-animedel-nt28-145-xl", "pfy-sg-animedel-nt29-145-s", "pfy-sg-animedel-nt29-145-m", "pfy-sg-animedel-nt29-145-l", "pfy-sg-animedel-nt29-145-xl", "pfy-sg-animedel-nt30-145-s", "pfy-sg-animedel-nt30-145-m", "pfy-sg-animedel-nt30-145-l", "pfy-sg-animedel-nt30-145-xl", "pfy-sg-animedel-nt31-145-s", "pfy-sg-animedel-nt31-145-m", "pfy-sg-animedel-nt31-145-l", "pfy-sg-animedel-nt31-145-xl", "pfy-sg-animedel-nt32-145-s", "pfy-sg-animedel-nt32-145-m", "pfy-sg-animedel-nt32-145-l", "pfy-sg-animedel-nt32-145-xl", "pfy-sg-animedel-nt34-145-s", "pfy-sg-animedel-nt34-145-m", "pfy-sg-animedel-nt34-145-l", "pfy-sg-animedel-nt34-145-xl", "pfy-sg-animedel-nt35-145-s", "pfy-sg-animedel-nt35-145-m", "pfy-sg-animedel-nt35-145-l", "pfy-sg-animedel-nt35-145-xl", "pfy-sg-animedel-nt36-145-s", "pfy-sg-animedel-nt36-145-m", "pfy-sg-animedel-nt36-145-l", "pfy-sg-animedel-nt36-145-xl", "pfy-sg-animedel-nt37-145-s", "pfy-sg-animedel-nt37-145-m", "pfy-sg-animedel-nt37-145-l", "pfy-sg-animedel-nt37-145-xl", "pfy-sg-animedel-nt38-145-s", "pfy-sg-animedel-nt38-145-m", "pfy-sg-animedel-nt38-145-l", "pfy-sg-animedel-nt38-145-xl", "pfy-sg-animedel-nt39-145-s", "pfy-sg-animedel-nt39-145-m", "pfy-sg-animedel-nt39-145-l", "pfy-sg-animedel-nt39-145-xl", "pfy-sg-animedel-nt40-145-s", "pfy-sg-animedel-nt40-145-m", "pfy-sg-animedel-nt40-145-l", "pfy-sg-animedel-nt40-145-xl", "pfy-sg-animedel-nt41-145-s", "pfy-sg-animedel-nt41-145-m", "pfy-sg-animedel-nt41-145-l", "pfy-sg-animedel-nt41-145-xl", "pfy-sg-animedel-nt42-145-s", "pfy-sg-animedel-nt42-145-m", "pfy-sg-animedel-nt42-145-l", "pfy-sg-animedel-nt42-145-xl", "pfy-sg-animedel-nt43-145-s", "pfy-sg-animedel-nt43-145-m", "pfy-sg-animedel-nt43-145-l", "pfy-sg-animedel-nt43-145-xl", "pfy-sg-animedel-nt44-145-s", "pfy-sg-animedel-nt44-145-m", "pfy-sg-animedel-nt44-145-l", "pfy-sg-animedel-nt44-145-xl", "pfy-sg-animedel-nt45-145-s", "pfy-sg-animedel-nt45-145-m", "pfy-sg-animedel-nt45-145-l", "pfy-sg-animedel-nt45-145-xl", "pfy-sg-animedel-nt46-145-s", "pfy-sg-animedel-nt46-145-m", "pfy-sg-animedel-nt46-145-l", "pfy-sg-animedel-nt46-145-xl", "pfy-sg-animedel-nt47-145-s", "pfy-sg-animedel-nt47-145-m", "pfy-sg-animedel-nt47-145-l", "pfy-sg-animedel-nt47-145-xl", "pfy-sg-animedel-nt48-145-s", "pfy-sg-animedel-nt48-145-m", "pfy-sg-animedel-nt48-145-l", "pfy-sg-animedel-nt48-145-xl", "pfy-sg-animedel-nt49-145-s", "pfy-sg-animedel-nt49-145-m", "pfy-sg-animedel-nt49-145-l", "pfy-sg-animedel-nt49-145-xl", "pfy-sg-animedel-nt50-145-s", "pfy-sg-animedel-nt50-145-m", "pfy-sg-animedel-nt50-145-l", "pfy-sg-animedel-nt50-145-xl", "pfy-sg-animedel-nt51-145-s", "pfy-sg-animedel-nt51-145-m", "pfy-sg-animedel-nt51-145-l", "pfy-sg-animedel-nt51-145-xl", "pfy-sg-animedel-nt52-145-s", "pfy-sg-animedel-nt52-145-m", "pfy-sg-animedel-nt52-145-l", "pfy-sg-animedel-nt52-145-xl", "pfy-sg-animedel-nt53-145-s", "pfy-sg-animedel-nt53-145-m", "pfy-sg-animedel-nt53-145-l", "pfy-sg-animedel-nt53-145-xl", "pfy-sg-animedel-nt54-145-s", "pfy-sg-animedel-nt54-145-m", "pfy-sg-animedel-nt54-145-l", "pfy-sg-animedel-nt54-145-xl", "pfy-sg-animedel-nt55-145-s", "pfy-sg-animedel-nt55-145-m", "pfy-sg-animedel-nt55-145-l", "pfy-sg-animedel-nt55-145-xl", "pfy-sg-animedel-nt56-145-s", "pfy-sg-animedel-nt56-145-m", "pfy-sg-animedel-nt56-145-l", "pfy-sg-animedel-nt56-145-xl", "pfy-sg-animedel-nt57-145-s", "pfy-sg-animedel-nt57-145-m", "pfy-sg-animedel-nt57-145-l", "pfy-sg-animedel-nt57-145-xl", "pfy-sg-animedel-nt58-145-s", "pfy-sg-animedel-nt58-145-m", "pfy-sg-animedel-nt58-145-l", "pfy-sg-animedel-nt58-145-xl", "pfy-sg-animedel-nt59-145-s", "pfy-sg-animedel-nt59-145-m", "pfy-sg-animedel-nt59-145-l", "pfy-sg-animedel-nt59-145-xl", "pfy-sg-animedel-nt60-145-s", "pfy-sg-animedel-nt60-145-m", "pfy-sg-animedel-nt60-145-l", "pfy-sg-animedel-nt60-145-xl", "pfy-sg-animedel-nt61-145-s", "pfy-sg-animedel-nt61-145-m", "pfy-sg-animedel-nt61-145-l", "pfy-sg-animedel-nt61-145-xl", "pfy-sg-animedel-nt62-145-s", "pfy-sg-animedel-nt62-145-m", "pfy-sg-animedel-nt62-145-l", "pfy-sg-animedel-nt62-145-xl", "pfy-sg-animedel-nt63-145-s", "pfy-sg-animedel-nt63-145-m", "pfy-sg-animedel-nt63-145-l", "pfy-sg-animedel-nt63-145-xl", "pfy-sg-animedel-nt64-145-s", "pfy-sg-animedel-nt64-145-m", "pfy-sg-animedel-nt64-145-l", "pfy-sg-animedel-nt64-145-xl", "pfy-sg-animedel-nt65-145-s", "pfy-sg-animedel-nt65-145-m", "pfy-sg-animedel-nt65-145-l", "pfy-sg-animedel-nt65-145-xl", "pfy-sg-animedel-nt66-145-s", "pfy-sg-animedel-nt66-145-m", "pfy-sg-animedel-nt66-145-l", "pfy-sg-animedel-nt66-145-xl", "pfy-sg-animedel-nt67-145-s", "pfy-sg-animedel-nt67-145-m", "pfy-sg-animedel-nt67-145-l", "pfy-sg-animedel-nt67-145-xl", "pfy-sg-animedel-nt68-145-s", "pfy-sg-animedel-nt68-145-m", "pfy-sg-animedel-nt68-145-l", "pfy-sg-animedel-nt68-145-xl", "pfy-sg-animedel-nt69-145-s", "pfy-sg-animedel-nt69-145-m", "pfy-sg-animedel-nt69-145-l", "pfy-sg-animedel-nt69-145-xl", "pfy-sg-animedel-nt70-145-s", "pfy-sg-animedel-nt70-145-m", "pfy-sg-animedel-nt70-145-l", "pfy-sg-animedel-nt70-145-xl", "pfy-sg-animedel-nt71-145-s", "pfy-sg-animedel-nt71-145-m", "pfy-sg-animedel-nt71-145-l", "pfy-sg-animedel-nt71-145-xl", "pfy-sg-animedel-nt72-145-s", "pfy-sg-animedel-nt72-145-m", "pfy-sg-animedel-nt72-145-l", "pfy-sg-animedel-nt72-145-xl", "pfy-sg-animedel-nt73-145-s", "pfy-sg-animedel-nt73-145-m", "pfy-sg-animedel-nt73-145-l", "pfy-sg-animedel-nt73-145-xl", "pfy-sg-animedel-nt74-145-s", "pfy-sg-animedel-nt74-145-m", "pfy-sg-animedel-nt74-145-l", "pfy-sg-animedel-nt74-145-xl", "pfy-sg-animedel-nt75-145-s", "pfy-sg-animedel-nt75-145-m", "pfy-sg-animedel-nt75-145-l", "pfy-sg-animedel-nt75-145-xl", "pfy-sg-animedel-nt33-145-s", "pfy-sg-animedel-nt33-145-m", "pfy-sg-animedel-nt33-145-l", "pfy-sg-animedel-nt33-145-xl"]);
  const PRINTIFY_EU_ORIGINS = new Set(["Germany", "Czech Republic"]);
  function printifyAllowed(item) { return Boolean(item) && PRINTIFY_ALLOW.has(String(item.id)) && PRINTIFY_EU_ORIGINS.has(String(item.origin || "")); }
  /** Customer-facing (Norwegian) names for supplier category values. Per-store overrides: config.catMap. */
  const CAT_NB = {
    "apparel": "Klær",
    "kids apparel": "Barneklær",
    "baby apparel": "Babyklær",
    "mugs": "Krus",
    "posters": "Plakater",
    "canvas": "Lerretsbilder",
    "bags": "Vesker",
    "tote-bags": "Handlenett",
    "stationery": "Papirvarer",
    "accessories": "Tilbehør",
    "home": "Hjem",
    "phone-cases": "Mobildeksler",
    "pet supplies": "Dyreutstyr",
    "dog toys": "Hundeleker",
    "cat toys": "Kattehjørnet",
    "pet bed": "Senger og tepper",
    "pet beds": "Senger og tepper",
    "feeder": "Fôring",
    "grooming": "Tur og pelsstell"
  };
  /* Soft storefront accents — never supplier brand colours on product cards. */
  const BRAND_COLORS = {
    cj: "#E07A5F",
    printify: "#81B29A",
    gelato: "#E07A5F",
    printful: "#81B29A"
  };
  /** Infer a Norwegian pet category from English/Norwegian product text (live CJ titles). */
  const PET_CAT_RULES = [
    [/\b(feeder|bowl|fontaine|fountain|dispenser|skål|fôr|matskål|rice pot)\b/i, "Fôring"],
    [/\b(kennel|house|bed|blanket|mattress|jumper|seng|teppe|hundehus|katteseng)\b/i, "Senger og tepper"],
    [/\b(tunnel|scratch|climbing|balcony|cat toy|katte)\b/i, "Kattehjørnet"],
    [/\b(hamster|small animal|smådyr)\b/i, "Smådyr"],
    [/\b(toy|molar|chew|leke|tygge)\b/i, "Hundeleker"],
    [/\b(leash|collar|harness|poop|bag|groom|cleaner|bark|guardrail|clip|bånd|halsbånd|sele|bæsje)\b/i, "Tur og pelsstell"],
    [/\b(mug|krus)\b/i, "Krus"],
    [/\b(poster|plakat)\b/i, "Plakater"],
    [/\b(tote|veske|handlenett)\b/i, "Vesker"],
    [/\b(hoodie|tee|t-skjorte|crewneck|hettegenser|klær)\b/i, "Klær"],
    [/\b(notebook|sticker|notatbok|klistremerke)\b/i, "Papirvarer"]
  ];
  function inferPetCategory(text, fallback) {
    const hit = PET_CAT_RULES.find(rule => rule[0].test(String(text || "")));
    if (hit) return hit[1];
    return fallback !== undefined ? fallback : "Dyreutstyr";
  }
  /** Customer-facing titles never include a sourcing brand. */
  function stripSupplierWords(value) {
    return String(value || "")
      .replace(/\b(cj(?:\s*dropshipping)?|printify|gelato|printful|dropi)\b/gi, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
  }
  /** Light Norwegian cleanup for English pet titles from live supplier APIs. */
  function displayNameNb(name) {
    let s = stripSupplierWords(name);
    if (!s) return "Produkt";
    if (/[æøåÆØÅ]/.test(s) || /\b(krus|plakat|hund|katt|skål|bånd|seng|leke|fôr|handlenett|hettegenser|notatbok|klistremerke)\b/i.test(s)) return s;
    s = s.replace(/\bPet Supplies\b/gi, "").replace(/\bPet Supply\b/gi, "").replace(/\bCat Supplies\b/gi, "")
      .replace(/\bDog Supplies\b/gi, "").replace(/\bNew\b/gi, "").replace(/\s{2,}/g, " ").trim();
    const swaps = [
      [/\bSmart Feeder(?:\s+Timing)?\b/i, "Smart fôrautomat med timer"],
      [/\bWarm pet house\b/i, "Varmt kjæledyrhus"],
      [/\bPortable Cleaning Care\b/i, "Portabelt rensesett"],
      [/\bCat Toys Small Dog\b/i, "Leker til katt og liten hund"],
      [/\bBack Seat Pet Guardrail\b/i, "Sikkerhetsgitter til baksete"],
      [/\bAnti-eating\b/i, "Halskrage mot slikking"],
      [/\bDog Poop Bag\b/i, "Bæsjeposer til hund"],
      [/\bPoop Bag\b/i, "Bæsjeposer"],
      [/\bCowboy Horseback Riding Costume\b/i, "Kostyme – cowboy"],
      [/\bPet molar supplies\b/i, "Tyggeleke"],
      [/\bUltrasonic Bark Stop\b/i, "Ultralyd mot bjeffing"],
      [/\bPortable Ladder\b/i, "Portabel stige"],
      [/\bWarm Detachable Kennel\b/i, "Varmt avtagbart hundehus"],
      [/\bCat Hair Cleaner\b/i, "Rulle for dyrehår"],
      [/\bDog Bag\b/i, "Bæretaske til hund"],
      [/\bkeychain\b/i, "Nøkkelring"],
      [/\bHamster Toy House\b/i, "Lekehus til hamster"],
      [/\bPolyester Collar\b/i, "Halsbånd i polyester"],
      [/\bDog Food Set\b/i, "Hundeskål-sett"],
      [/\bInteractive Training\b/i, "Interaktiv tyggeleke"],
      [/\bCollapsible Channel Cat Toys\b/i, "Sammenleggbar leketunnel til katt"],
      [/\bAnti Overturning Rice Pot\b/i, "Stabil matskål"],
      [/\bantibacterial dog oral deodorant\b/i, "Munnpleie til hund"],
      [/\bRetractable Adjustable Dog Leash\b/i, "Uttrekkbart hundebeide"],
      [/\bCollar Bark Stop\b/i, "Halsbånd mot bjeffing"],
      [/\bCeramic Cat Bowl\b/i, "Keramikkskål til katt"],
      [/\bBalcony Hanging Pet Bed\b/i, "Hengende katteseng"],
      [/\bStool Bag Dispenser\b/i, "Dispenser til bæsjeposer"],
      [/\bDog Jumper\b/i, "Hundegenser"],
      [/\bClip Poopers\b/i, "Hentesaks til bæsj"],
      [/\bMug\b/i, "Krus"],
      [/\bPoster\b/i, "Plakat"],
      [/\bTote\b/i, "Handlenett"],
      [/\bHoodie\b/i, "Hettegenser"],
      [/\bTee\b/i, "T-skjorte"],
      [/\bNotebook\b/i, "Notatbok"],
      [/\bSticker\b/i, "Klistremerke"]
    ];
    for (const [rx, nb] of swaps) s = s.replace(rx, nb);
    s = s.replace(/\bPet\b/gi, "").replace(/\s{2,}/g, " ").replace(/^[-–·\s]+|[-–·\s]+$/g, "").trim();
    return s || "Produkt";
  }

  window.nordicCatalogs = { cj: [], printify: [], gelato: [], printful: [] };
  window.nordicActiveSupplier = "cj";

  /* Prices come only from the server: catalog APIs and the public /catalog fallback JSON carry the final NOK price
     (`priceNok`, rule in functions/_shared/pricing.ts) and never the supplier cost. Items without a price are hidden. */
  /** `base` stays EUR-denominated (pages show base x market rate); NOK 11.7 per EUR, same as markets.NO.rate. */
  const NOK_PER_EUR = 11.7;

  function priceNok(item) {
    const nok = Number(item && item.priceNok);
    return Number.isFinite(nok) && nok > 0 ? nok : 0;
  }

  /* Supplier/catalog status is internal: kept on <html data-catalog-status> for debugging, never shown to customers. */
  function setStatus(text, online) {
    document.documentElement.setAttribute("data-catalog-status", (online ? "online: " : "offline: ") + text);
  }

  function curated(item, index, category, provider) {
    const nok = priceNok(item);
    const baseId = ID_BASE[provider] || 90001;
    const rawId = item.id != null ? String(item.id) : "";
    /* UI ids must be exact numbers. Long supplier ids (19-digit CJ pids) are never rounded:
       the UI uses their last 15 digits and the full id stays a string in externalId / cjPid. */
    const tail = /^\d+$/.test(rawId) ? (Number.isSafeInteger(Number(rawId)) ? Number(rawId) : Number(rawId.slice(-15))) : 0;
    const numericId = tail > 0 ? tail : null;
    const rawName = item.name || item.nameEn || "";
    const out = {
      id: numericId != null ? numericId : baseId + index,
      externalId: String(item.id || item.gelatoProductUid || item.printfulProductId || item.printifyProductId || ""),
      name: displayNameNb(rawName),
      cat: item.category || item.cat || category,
      base: nok > 0 ? nok / NOK_PER_EUR : 0,
      priceNok: nok,
      v: "v" + ((index % 4) + 1),
      tag: "", /* filled with category label before storefront render — never a supplier name */
      brand: "Animedel",
      image: item.image || "",
      sku: item.sku || "",
      supplier: provider, /* internal key only; not shown in UI */
      provider: provider,
      badgeColor: BRAND_COLORS[provider] || "#E07A5F"
    };
    if (item.printifyProductId) out.printifyProductId = item.printifyProductId;
    if (item.printifyVariantId) out.printifyVariantId = item.printifyVariantId;
    if (item.printifyProductId && item.size) out.size = String(item.size); /* one card per garment: size is a choice */
    if (item.printfulProductId) out.printfulProductId = item.printfulProductId;
    if (item.gelatoProductUid) out.gelatoProductUid = item.gelatoProductUid;
    if (item.printfulSyncVariantId) out.printfulSyncVariantId = String(item.printfulSyncVariantId);
    if (item.printfulVariantId) out.printfulVariantId = String(item.printfulVariantId);
    if (item.printfulSource) out.printfulSource = String(item.printfulSource);
    if (provider === "cj" && rawId) out.cjPid = rawId;
    if (item.quote) out.quote = String(item.quote);
    return out;
  }

  async function loadJson(url) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) return [];
      const data = await response.json();
      if (Array.isArray(data)) return data;
      if (Array.isArray(data.products)) return data.products;
      return [];
    } catch (_) {
      return [];
    }
  }

  async function loadApiProducts(endpoint, ms) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), ms || SOURCE_TIMEOUT_MS);
    try {
      const response = await fetch(endpoint, { signal: timeout.signal, cache: "no-store" });
      if (!response.ok) return [];
      const payload = await response.json();
      if (Array.isArray(payload.products)) return payload.products;
      if (Array.isArray(payload)) return payload;
      return [];
    } catch (_) {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  /* Items whose name matches config.cjExclude are hidden unless CJ reports a CE certification (store setting). */
  function cjAllowed(config) {
    if (!config || !config.cjExclude) return () => true;
    const rx = new RegExp(config.cjExclude, "i");
    return item => !rx.test(String(item.name || item.nameEn || "")) || item.hasCECertification === true || item.hasCECertification === "true";
  }

  async function loadCjSelected(config) {
    const allowed = cjAllowed(config);
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), SOURCE_TIMEOUT_MS);
    try {
      const url = ENDPOINTS.cj + "?q=" + encodeURIComponent(config.query || "");
      const response = await fetch(url, { signal: timeout.signal, cache: "no-store" });
      if (response.ok) {
        const payload = await response.json();
        if (Array.isArray(payload.products) && payload.products.length) {
          return payload.products
            .filter(allowed)
            .map((item, index) => curated(item, index, config.category, "cj"))
            .filter(item => item.base > 0)
            .slice(0, 1500); // curated set (150) + trend winners
        }
      }
    } catch (_) {
      /* fall through to local */
    } finally {
      clearTimeout(timer);
    }
    if (config.cjLocalFallback === false) return []; // store sells CJ winners only (no generic local fallback)
    const localItems = await loadJson(LOCAL_FILES.cj);
    return localItems.filter(allowed).map((item, index) => curated(item, index, config.category, "cj")).filter(item => item.base > 0).slice(0, 150);
  }

  async function loadPodCatalog(provider, category, query) {
    if (!SOURCE_ORDER.includes(provider)) return []; // POD sources disabled: no request, nothing rendered
    const q = encodeURIComponent(podQuery(query || ""));
    let apiItems = await loadApiProducts(ENDPOINTS[provider] + "?q=" + q, BACKGROUND_SOURCES.includes(provider) ? BACKGROUND_TIMEOUT_MS : SOURCE_TIMEOUT_MS);
    if (provider === "printify") apiItems = apiItems.filter(printifyAllowed); // only the approved EU-printed batch
    if (apiItems.length) {
      return apiItems.map((item, index) => curated({ ...item, provider }, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
    }
    // Printify may still use curated selected JSON. Gelato/Printful NEVER use *-selected clones.
    if (provider === "printify") {
      const selected = (await loadJson(LOCAL_FILES.printify)).filter(printifyAllowed);
      if (selected.length) {
        return selected.map((item, index) => curated(item, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
      }
      const fallback = (await loadJson(LOCAL_FILES.printifyFallback)).filter(printifyAllowed);
      return fallback.map((item, index) => curated(item, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
    }
    // Empty local fallback only (never gelato-selected / printful-selected)
    const localItems = await loadJson(LOCAL_FILES[provider]);
    return localItems.map((item, index) => curated(item, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
  }

  /* Cart rendering looks items up with list.find(), so find() on the storefront list also searches every
     supplier catalog (e.g. items restored from a saved cart that are de-duplicated out of the grid). */
  /* Size/colour lines chosen in variant-picker.js: never in the grid, but found by the cart. */
  function variantPool(mapper) {
    const extra = typeof window.nordicVariantItems === "function" ? window.nordicVariantItems() : [];
    return mapper ? extra.map(mapper) : extra;
  }

  function withCrossCatalogFind(list, mapper) {
    const all = Object.keys(window.nordicCatalogs || {}).flatMap(k => Array.isArray(window.nordicCatalogs[k]) ? window.nordicCatalogs[k] : []);
    const pool = mapper ? all.map(mapper) : all;
    Object.defineProperty(list, "find", {
      value: function (predicate, thisArg) { return Array.prototype.find.call(this, predicate, thisArg) || pool.find(predicate, thisArg) || variantPool(mapper).find(predicate, thisArg); },
      configurable: true, writable: true, enumerable: false
    });
    return list;
  }

  /* Printful/Gelato categories are product-type names ("All-Over Print Tote Bag"): group them by keyword. */
  const POD_CAT_RULES = [
    [/\b(mugs?|cups?|tumblers?|bottles?)\b/i, "Krus"],
    [/\b(posters?|prints?|canvas|framed|wall art)\b/i, "Plakater"],
    [/\b(totes?|bags?|backpacks?|fanny|pouch)\b/i, "Vesker"],
    [/\b(t-?shirts?|tees?|hoodies?|sweatshirts?|crewnecks?|shirts?|tank|leggings|joggers|shorts|dress|onesie|bodysuit|apparel|socks)\b/i, "Klær"],
    [/\b(phone|iphone|samsung|case)\b/i, "Mobildeksler"],
    [/\b(notebooks?|journals?|stickers?|cards?|stationery)\b/i, "Papirvarer"],
    [/\b(hats?|caps?|beanies?|bucket)\b/i, "Tilbehør"],
    [/\b(pillows?|blankets?|towels?|mats?|aprons?|candles?|ornaments?)\b/i, "Hjem"]
  ];
  function podCategory(item) {
    const text = String(item.cat || "") + " " + String(item.name || "");
    const hit = POD_CAT_RULES.find(rule => rule[0].test(text));
    return hit ? hit[1] : "Tilbehør";
  }

  function catLabel(item, provider, cfg) {
    const raw = String(item.cat || "").trim();
    const key = raw.toLowerCase();
    if (cfg.catMap && cfg.catMap[key]) return cfg.catMap[key];
    if (CAT_NB[key]) return CAT_NB[key];
    /* Already a Norwegian store category (local curated JSON). */
    if (/[æøåÆØÅ]/.test(raw) || /^(Hundeleker|Kattehjørnet|Senger og tepper|Fôring|Tur og pelsstell|Smådyr|Tilbehør|Klær|Krus|Plakater|Vesker|Papirvarer|Dyreutstyr)$/i.test(raw)) {
      return raw;
    }
    const inferred = inferPetCategory((item.name || "") + " " + raw, "");
    if (inferred) return inferred;
    /* CJ "category" is often only the store sector / search word: fall back to store category or inference. */
    if (provider === "cj" || !key || key === String(cfg.query || "").toLowerCase() || key === podQuery(cfg.query)) {
      return inferPetCategory(item.name || "", cfg.category || "Dyreutstyr");
    }
    if (provider === "printful" || provider === "gelato") return podCategory(item);
    return raw;
  }

  /* Storefront rule (owner, 2026-10-02): every product that has an image is shown. */
  /* 2026-10-31 (sincert): only products with a confirmed certificate are shown. Restore with restaurar_por_sku.py. */
  const NORDIC_CERT_ONLY = true;
  const NORDIC_CERTIFIED = new Set(["pfy-suv-animedel-alpaca-alce-1016", "pfy-suv-animedel-alpaca-alce-145-s", "pfy-suv-animedel-alpaca-alce-145-m", "pfy-suv-animedel-alpaca-alce-145-l", "pfy-suv-animedel-alpaca-alce-145-xl", "pfy-suv-animedel-alpaca-alce-441", "pfy-suv-animedel-alpaca-alce-443", "pfy-suv-animedel-alpaca-alce-475", "pfy-suv-animedel-alpaca-alce-476", "pfy-suv-animedel-alpaca-alce-49-s", "pfy-suv-animedel-alpaca-alce-49-m", "pfy-suv-animedel-alpaca-alce-49-l", "pfy-suv-animedel-alpaca-alce-49-xl", "pfy-suv-animedel-alpaca-alce-731", "pfy-suv-animedel-alpaca-alce-77-s", "pfy-suv-animedel-alpaca-alce-77-m", "pfy-suv-animedel-alpaca-alce-77-l", "pfy-suv-animedel-alpaca-alce-77-xl", "pfy-suv-animedel-banderas-escandinavas-1016", "pfy-suv-animedel-banderas-escandinavas-145-s", "pfy-suv-animedel-banderas-escandinavas-145-m", "pfy-suv-animedel-banderas-escandinavas-145-l", "pfy-suv-animedel-banderas-escandinavas-145-xl", "pfy-suv-animedel-banderas-escandinavas-441", "pfy-suv-animedel-banderas-escandinavas-443", "pfy-suv-animedel-banderas-escandinavas-475", "pfy-suv-animedel-banderas-escandinavas-476", "pfy-suv-animedel-banderas-escandinavas-49-s", "pfy-suv-animedel-banderas-escandinavas-49-m", "pfy-suv-animedel-banderas-escandinavas-49-l", "pfy-suv-animedel-banderas-escandinavas-49-xl", "pfy-suv-animedel-banderas-escandinavas-731", "pfy-suv-animedel-banderas-escandinavas-77-s", "pfy-suv-animedel-banderas-escandinavas-77-m", "pfy-suv-animedel-banderas-escandinavas-77-l", "pfy-suv-animedel-banderas-escandinavas-77-xl", "pfy-suv-animedel-navidad-1016", "pfy-suv-animedel-navidad-145-s", "pfy-suv-animedel-navidad-145-m", "pfy-suv-animedel-navidad-145-l", "pfy-suv-animedel-navidad-145-xl", "pfy-suv-animedel-navidad-441", "pfy-suv-animedel-navidad-443", "pfy-suv-animedel-navidad-475", "pfy-suv-animedel-navidad-476", "pfy-suv-animedel-navidad-49-s", "pfy-suv-animedel-navidad-49-m", "pfy-suv-animedel-navidad-49-l", "pfy-suv-animedel-navidad-49-xl", "pfy-suv-animedel-navidad-731", "pfy-suv-animedel-navidad-77-s", "pfy-suv-animedel-navidad-77-m", "pfy-suv-animedel-navidad-77-l", "pfy-suv-animedel-navidad-77-xl", "pfy-suv-animedel-troll-1016", "pfy-suv-animedel-troll-145-s", "pfy-suv-animedel-troll-145-m", "pfy-suv-animedel-troll-145-l", "pfy-suv-animedel-troll-145-xl", "pfy-suv-animedel-troll-441", "pfy-suv-animedel-troll-443", "pfy-suv-animedel-troll-475", "pfy-suv-animedel-troll-476", "pfy-suv-animedel-troll-49-s", "pfy-suv-animedel-troll-49-m", "pfy-suv-animedel-troll-49-l", "pfy-suv-animedel-troll-49-xl", "pfy-suv-animedel-troll-731", "pfy-suv-animedel-troll-77-s", "pfy-suv-animedel-troll-77-m", "pfy-suv-animedel-troll-77-l", "pfy-suv-animedel-troll-77-xl", "pfy-suv-animedel-vicuna-reno-1016", "pfy-suv-animedel-vicuna-reno-145-s", "pfy-suv-animedel-vicuna-reno-145-m", "pfy-suv-animedel-vicuna-reno-145-l", "pfy-suv-animedel-vicuna-reno-145-xl", "pfy-suv-animedel-vicuna-reno-441", "pfy-suv-animedel-vicuna-reno-443", "pfy-suv-animedel-vicuna-reno-475", "pfy-suv-animedel-vicuna-reno-476", "pfy-suv-animedel-vicuna-reno-49-s", "pfy-suv-animedel-vicuna-reno-49-m", "pfy-suv-animedel-vicuna-reno-49-l", "pfy-suv-animedel-vicuna-reno-49-xl", "pfy-suv-animedel-vicuna-reno-731", "pfy-suv-animedel-vicuna-reno-77-s", "pfy-suv-animedel-vicuna-reno-77-m", "pfy-suv-animedel-vicuna-reno-77-l", "pfy-suv-animedel-vicuna-reno-77-xl", "pfy-pet-tote", "pfy-pet-poster-art", "pfy-pet-poster-type", "pfy-pet-journal", "pfy-pet-sticker", "pfy-pet-tee-white-s", "pfy-pet-tee-white-m", "pfy-pet-tee-white-l", "pfy-pet-tee-white-xl", "pfy-pet-hoodie-black-s", "pfy-pet-hoodie-black-m", "pfy-pet-hoodie-black-l", "pfy-pet-hoodie-black-xl", "pfy-pet-crew-sand-s", "pfy-pet-crew-sand-m", "pfy-pet-crew-sand-l", "pfy-pet-crew-sand-xl", "pfy-sg-animedel-d1-145-s", "pfy-sg-animedel-d1-145-m", "pfy-sg-animedel-d1-145-l", "pfy-sg-animedel-d1-145-xl", "pfy-sg-animedel-d2-145-s", "pfy-sg-animedel-d2-145-m", "pfy-sg-animedel-d2-145-l", "pfy-sg-animedel-d2-145-xl", "pfy-sg-animedel-d3-145-s", "pfy-sg-animedel-d3-145-m", "pfy-sg-animedel-d3-145-l", "pfy-sg-animedel-d3-145-xl", "pfy-sg-animedel-d4-145-s", "pfy-sg-animedel-d4-145-m", "pfy-sg-animedel-d4-145-l", "pfy-sg-animedel-d4-145-xl", "pfy-sg-animedel-d5-145-s", "pfy-sg-animedel-d5-145-m", "pfy-sg-animedel-d5-145-l", "pfy-sg-animedel-d5-145-xl", "pfy-sg-animedel-d6-145-s", "pfy-sg-animedel-d6-145-m", "pfy-sg-animedel-d6-145-l", "pfy-sg-animedel-d6-145-xl", "pfy-sg-animedel-d7-145-s", "pfy-sg-animedel-d7-145-m", "pfy-sg-animedel-d7-145-l", "pfy-sg-animedel-d7-145-xl", "pfy-sg-animedel-d8-145-s", "pfy-sg-animedel-d8-145-m", "pfy-sg-animedel-d8-145-l", "pfy-sg-animedel-d8-145-xl", "pfy-sg-animedel-d9-145-s", "pfy-sg-animedel-d9-145-m", "pfy-sg-animedel-d9-145-l", "pfy-sg-animedel-d9-145-xl", "pfy-sg-animedel-d10-145-s", "pfy-sg-animedel-d10-145-m", "pfy-sg-animedel-d10-145-l", "pfy-sg-animedel-d10-145-xl", "pfy-sg-animedel-d11-145-s", "pfy-sg-animedel-d11-145-m", "pfy-sg-animedel-d11-145-l", "pfy-sg-animedel-d11-145-xl", "pfy-sg-animedel-d12-145-s", "pfy-sg-animedel-d12-145-m", "pfy-sg-animedel-d12-145-l", "pfy-sg-animedel-d12-145-xl", "pfy-sg-animedel-d13-145-s", "pfy-sg-animedel-d13-145-m", "pfy-sg-animedel-d13-145-l", "pfy-sg-animedel-d13-145-xl", "pfy-sg-animedel-d14-145-s", "pfy-sg-animedel-d14-145-m", "pfy-sg-animedel-d14-145-l", "pfy-sg-animedel-d14-145-xl", "pfy-sg-animedel-d15-145-s", "pfy-sg-animedel-d15-145-m", "pfy-sg-animedel-d15-145-l", "pfy-sg-animedel-d15-145-xl", "pfy-sg-animedel-d16-145-s", "pfy-sg-animedel-d16-145-m", "pfy-sg-animedel-d16-145-l", "pfy-sg-animedel-d16-145-xl", "pfy-sg-animedel-d17-145-s", "pfy-sg-animedel-d17-145-m", "pfy-sg-animedel-d17-145-l", "pfy-sg-animedel-d17-145-xl", "pfy-sg-animedel-d18-145-s", "pfy-sg-animedel-d18-145-m", "pfy-sg-animedel-d18-145-l", "pfy-sg-animedel-d18-145-xl", "pfy-sg-animedel-d19-145-s", "pfy-sg-animedel-d19-145-m", "pfy-sg-animedel-d19-145-l", "pfy-sg-animedel-d19-145-xl", "pfy-sg-animedel-d20-145-s", "pfy-sg-animedel-d20-145-m", "pfy-sg-animedel-d20-145-l", "pfy-sg-animedel-d20-145-xl", "pfy-sg-animedel-d21-145-s", "pfy-sg-animedel-d21-145-m", "pfy-sg-animedel-d21-145-l", "pfy-sg-animedel-d21-145-xl", "pfy-sg-animedel-d22-145-s", "pfy-sg-animedel-d22-145-m", "pfy-sg-animedel-d22-145-l", "pfy-sg-animedel-d22-145-xl", "pfy-sg-animedel-d23-145-s", "pfy-sg-animedel-d23-145-m", "pfy-sg-animedel-d23-145-l", "pfy-sg-animedel-d23-145-xl", "pfy-sg-animedel-d24-145-s", "pfy-sg-animedel-d24-145-m", "pfy-sg-animedel-d24-145-l", "pfy-sg-animedel-d24-145-xl", "pfy-sg-animedel-d25-145-s", "pfy-sg-animedel-d25-145-m", "pfy-sg-animedel-d25-145-l", "pfy-sg-animedel-d25-145-xl", "pfy-sg-animedel-d26-145-s", "pfy-sg-animedel-d26-145-m", "pfy-sg-animedel-d26-145-l", "pfy-sg-animedel-d26-145-xl", "pfy-sg-animedel-d27-145-s", "pfy-sg-animedel-d27-145-m", "pfy-sg-animedel-d27-145-l", "pfy-sg-animedel-d27-145-xl", "pfy-sg-animedel-d28-145-s", "pfy-sg-animedel-d28-145-m", "pfy-sg-animedel-d28-145-l", "pfy-sg-animedel-d28-145-xl", "pfy-sg-animedel-d29-145-s", "pfy-sg-animedel-d29-145-m", "pfy-sg-animedel-d29-145-l", "pfy-sg-animedel-d29-145-xl", "pfy-sg-animedel-d30-145-s", "pfy-sg-animedel-d30-145-m", "pfy-sg-animedel-d30-145-l", "pfy-sg-animedel-d30-145-xl", "pfy-sg-animedel-d31-145-s", "pfy-sg-animedel-d31-145-m", "pfy-sg-animedel-d31-145-l", "pfy-sg-animedel-d31-145-xl", "pfy-sg-animedel-d32-145-s", "pfy-sg-animedel-d32-145-m", "pfy-sg-animedel-d32-145-l", "pfy-sg-animedel-d32-145-xl", "pfy-sg-animedel-d33-145-s", "pfy-sg-animedel-d33-145-m", "pfy-sg-animedel-d33-145-l", "pfy-sg-animedel-d33-145-xl", "pfy-sg-animedel-d34-145-s", "pfy-sg-animedel-d34-145-m", "pfy-sg-animedel-d34-145-l", "pfy-sg-animedel-d34-145-xl", "pfy-sg-animedel-d35-145-s", "pfy-sg-animedel-d35-145-m", "pfy-sg-animedel-d35-145-l", "pfy-sg-animedel-d35-145-xl", "pfy-sg-animedel-d36-145-s", "pfy-sg-animedel-d36-145-m", "pfy-sg-animedel-d36-145-l", "pfy-sg-animedel-d36-145-xl", "pfy-sg-animedel-d37-145-s", "pfy-sg-animedel-d37-145-m", "pfy-sg-animedel-d37-145-l", "pfy-sg-animedel-d37-145-xl", "pfy-sg-animedel-d38-145-s", "pfy-sg-animedel-d38-145-m", "pfy-sg-animedel-d38-145-l", "pfy-sg-animedel-d38-145-xl", "pfy-sg-animedel-d39-145-s", "pfy-sg-animedel-d39-145-m", "pfy-sg-animedel-d39-145-l", "pfy-sg-animedel-d39-145-xl", "pfy-sg-animedel-d40-145-s", "pfy-sg-animedel-d40-145-m", "pfy-sg-animedel-d40-145-l", "pfy-sg-animedel-d40-145-xl", "pfy-sg-animedel-d41-145-s", "pfy-sg-animedel-d41-145-m", "pfy-sg-animedel-d41-145-l", "pfy-sg-animedel-d41-145-xl", "pfy-sg-animedel-d42-145-s", "pfy-sg-animedel-d42-145-m", "pfy-sg-animedel-d42-145-l", "pfy-sg-animedel-d42-145-xl", "pfy-sg-animedel-d43-145-s", "pfy-sg-animedel-d43-145-m", "pfy-sg-animedel-d43-145-l", "pfy-sg-animedel-d43-145-xl", "pfy-sg-animedel-d44-145-s", "pfy-sg-animedel-d44-145-m", "pfy-sg-animedel-d44-145-l", "pfy-sg-animedel-d44-145-xl", "pfy-sg-animedel-d45-145-s", "pfy-sg-animedel-d45-145-m", "pfy-sg-animedel-d45-145-l", "pfy-sg-animedel-d45-145-xl", "pfy-sg-animedel-d46-145-s", "pfy-sg-animedel-d46-145-m", "pfy-sg-animedel-d46-145-l", "pfy-sg-animedel-d46-145-xl", "pfy-sg-animedel-d47-145-s", "pfy-sg-animedel-d47-145-m", "pfy-sg-animedel-d47-145-l", "pfy-sg-animedel-d47-145-xl", "pfy-sg-animedel-d48-145-s", "pfy-sg-animedel-d48-145-m", "pfy-sg-animedel-d48-145-l", "pfy-sg-animedel-d48-145-xl", "pfy-sg-animedel-d49-145-s", "pfy-sg-animedel-d49-145-m", "pfy-sg-animedel-d49-145-l", "pfy-sg-animedel-d49-145-xl", "pfy-sg-animedel-d50-145-s", "pfy-sg-animedel-d50-145-m", "pfy-sg-animedel-d50-145-l", "pfy-sg-animedel-d50-145-xl", "pfy-sg-animedel-d51-145-s", "pfy-sg-animedel-d51-145-m", "pfy-sg-animedel-d51-145-l", "pfy-sg-animedel-d51-145-xl", "pfy-sg-animedel-d52-145-s", "pfy-sg-animedel-d52-145-m", "pfy-sg-animedel-d52-145-l", "pfy-sg-animedel-d52-145-xl", "pfy-sg-animedel-d53-145-s", "pfy-sg-animedel-d53-145-m", "pfy-sg-animedel-d53-145-l", "pfy-sg-animedel-d53-145-xl", "pfy-sg-animedel-d54-145-s", "pfy-sg-animedel-d54-145-m", "pfy-sg-animedel-d54-145-l", "pfy-sg-animedel-d54-145-xl", "pfy-sg-animedel-d55-145-s", "pfy-sg-animedel-d55-145-m", "pfy-sg-animedel-d55-145-l", "pfy-sg-animedel-d55-145-xl", "pfy-sg-animedel-d56-145-s", "pfy-sg-animedel-d56-145-m", "pfy-sg-animedel-d56-145-l", "pfy-sg-animedel-d56-145-xl", "pfy-sg-animedel-d57-145-s", "pfy-sg-animedel-d57-145-m", "pfy-sg-animedel-d57-145-l", "pfy-sg-animedel-d57-145-xl", "pfy-sg-animedel-d58-145-s", "pfy-sg-animedel-d58-145-m", "pfy-sg-animedel-d58-145-l", "pfy-sg-animedel-d58-145-xl", "pfy-sg-animedel-d59-145-s", "pfy-sg-animedel-d59-145-m", "pfy-sg-animedel-d59-145-l", "pfy-sg-animedel-d59-145-xl", "pfy-sg-animedel-d60-145-s", "pfy-sg-animedel-d60-145-m", "pfy-sg-animedel-d60-145-l", "pfy-sg-animedel-d60-145-xl", "pfy-sg-animedel-d61-145-s", "pfy-sg-animedel-d61-145-m", "pfy-sg-animedel-d61-145-l", "pfy-sg-animedel-d61-145-xl", "pfy-sg-animedel-d62-145-s", "pfy-sg-animedel-d62-145-m", "pfy-sg-animedel-d62-145-l", "pfy-sg-animedel-d62-145-xl", "pfy-sg-animedel-d63-145-s", "pfy-sg-animedel-d63-145-m", "pfy-sg-animedel-d63-145-l", "pfy-sg-animedel-d63-145-xl", "pfy-sg-animedel-d64-145-s", "pfy-sg-animedel-d64-145-m", "pfy-sg-animedel-d64-145-l", "pfy-sg-animedel-d64-145-xl", "pfy-sg-animedel-d65-145-s", "pfy-sg-animedel-d65-145-m", "pfy-sg-animedel-d65-145-l", "pfy-sg-animedel-d65-145-xl", "pfy-sg-animedel-d66-145-s", "pfy-sg-animedel-d66-145-m", "pfy-sg-animedel-d66-145-l", "pfy-sg-animedel-d66-145-xl", "pfy-sg-animedel-d67-145-s", "pfy-sg-animedel-d67-145-m", "pfy-sg-animedel-d67-145-l", "pfy-sg-animedel-d67-145-xl", "pfy-sg-animedel-d68-145-s", "pfy-sg-animedel-d68-145-m", "pfy-sg-animedel-d68-145-l", "pfy-sg-animedel-d68-145-xl", "pfy-sg-animedel-d69-145-s", "pfy-sg-animedel-d69-145-m", "pfy-sg-animedel-d69-145-l", "pfy-sg-animedel-d69-145-xl", "pfy-sg-animedel-d70-145-s", "pfy-sg-animedel-d70-145-m", "pfy-sg-animedel-d70-145-l", "pfy-sg-animedel-d70-145-xl", "pfy-sg-animedel-d71-145-s", "pfy-sg-animedel-d71-145-m", "pfy-sg-animedel-d71-145-l", "pfy-sg-animedel-d71-145-xl", "pfy-sg-animedel-d72-145-s", "pfy-sg-animedel-d72-145-m", "pfy-sg-animedel-d72-145-l", "pfy-sg-animedel-d72-145-xl", "pfy-sg-animedel-d73-145-s", "pfy-sg-animedel-d73-145-m", "pfy-sg-animedel-d73-145-l", "pfy-sg-animedel-d73-145-xl", "pfy-sg-animedel-d74-145-s", "pfy-sg-animedel-d74-145-m", "pfy-sg-animedel-d74-145-l", "pfy-sg-animedel-d74-145-xl", "pfy-sg-animedel-d75-145-s", "pfy-sg-animedel-d75-145-m", "pfy-sg-animedel-d75-145-l", "pfy-sg-animedel-d75-145-xl", "pfy-sg-animedel-nt00-145-s", "pfy-sg-animedel-nt00-145-m", "pfy-sg-animedel-nt00-145-l", "pfy-sg-animedel-nt00-145-xl", "pfy-sg-animedel-nt01-145-s", "pfy-sg-animedel-nt01-145-m", "pfy-sg-animedel-nt01-145-l", "pfy-sg-animedel-nt01-145-xl", "pfy-sg-animedel-nt02-145-s", "pfy-sg-animedel-nt02-145-m", "pfy-sg-animedel-nt02-145-l", "pfy-sg-animedel-nt02-145-xl", "pfy-sg-animedel-nt03-145-s", "pfy-sg-animedel-nt03-145-m", "pfy-sg-animedel-nt03-145-l", "pfy-sg-animedel-nt03-145-xl", "pfy-sg-animedel-nt04-145-s", "pfy-sg-animedel-nt04-145-m", "pfy-sg-animedel-nt04-145-l", "pfy-sg-animedel-nt04-145-xl", "pfy-sg-animedel-nt05-145-s", "pfy-sg-animedel-nt05-145-m", "pfy-sg-animedel-nt05-145-l", "pfy-sg-animedel-nt05-145-xl", "pfy-sg-animedel-nt06-145-s", "pfy-sg-animedel-nt06-145-m", "pfy-sg-animedel-nt06-145-l", "pfy-sg-animedel-nt06-145-xl", "pfy-sg-animedel-nt07-145-s", "pfy-sg-animedel-nt07-145-m", "pfy-sg-animedel-nt07-145-l", "pfy-sg-animedel-nt07-145-xl", "pfy-sg-animedel-nt08-145-s", "pfy-sg-animedel-nt08-145-m", "pfy-sg-animedel-nt08-145-l", "pfy-sg-animedel-nt08-145-xl", "pfy-sg-animedel-nt09-145-s", "pfy-sg-animedel-nt09-145-m", "pfy-sg-animedel-nt09-145-l", "pfy-sg-animedel-nt09-145-xl", "pfy-sg-animedel-nt10-145-s", "pfy-sg-animedel-nt10-145-m", "pfy-sg-animedel-nt10-145-l", "pfy-sg-animedel-nt10-145-xl", "pfy-sg-animedel-nt11-145-s", "pfy-sg-animedel-nt11-145-m", "pfy-sg-animedel-nt11-145-l", "pfy-sg-animedel-nt11-145-xl", "pfy-sg-animedel-nt12-145-s", "pfy-sg-animedel-nt12-145-m", "pfy-sg-animedel-nt12-145-l", "pfy-sg-animedel-nt12-145-xl", "pfy-sg-animedel-nt13-145-s", "pfy-sg-animedel-nt13-145-m", "pfy-sg-animedel-nt13-145-l", "pfy-sg-animedel-nt13-145-xl", "pfy-sg-animedel-nt14-145-s", "pfy-sg-animedel-nt14-145-m", "pfy-sg-animedel-nt14-145-l", "pfy-sg-animedel-nt14-145-xl", "pfy-sg-animedel-nt15-145-s", "pfy-sg-animedel-nt15-145-m", "pfy-sg-animedel-nt15-145-l", "pfy-sg-animedel-nt15-145-xl", "pfy-sg-animedel-nt16-145-s", "pfy-sg-animedel-nt16-145-m", "pfy-sg-animedel-nt16-145-l", "pfy-sg-animedel-nt16-145-xl", "pfy-sg-animedel-nt17-145-s", "pfy-sg-animedel-nt17-145-m", "pfy-sg-animedel-nt17-145-l", "pfy-sg-animedel-nt17-145-xl", "pfy-sg-animedel-nt18-145-s", "pfy-sg-animedel-nt18-145-m", "pfy-sg-animedel-nt18-145-l", "pfy-sg-animedel-nt18-145-xl", "pfy-sg-animedel-nt19-145-s", "pfy-sg-animedel-nt19-145-m", "pfy-sg-animedel-nt19-145-l", "pfy-sg-animedel-nt19-145-xl", "pfy-sg-animedel-nt20-145-s", "pfy-sg-animedel-nt20-145-m", "pfy-sg-animedel-nt20-145-l", "pfy-sg-animedel-nt20-145-xl", "pfy-sg-animedel-nt21-145-s", "pfy-sg-animedel-nt21-145-m", "pfy-sg-animedel-nt21-145-l", "pfy-sg-animedel-nt21-145-xl", "pfy-sg-animedel-nt22-145-s", "pfy-sg-animedel-nt22-145-m", "pfy-sg-animedel-nt22-145-l", "pfy-sg-animedel-nt22-145-xl", "pfy-sg-animedel-nt23-145-s", "pfy-sg-animedel-nt23-145-m", "pfy-sg-animedel-nt23-145-l", "pfy-sg-animedel-nt23-145-xl", "pfy-sg-animedel-nt24-145-s", "pfy-sg-animedel-nt24-145-m", "pfy-sg-animedel-nt24-145-l", "pfy-sg-animedel-nt24-145-xl", "pfy-sg-animedel-nt25-145-s", "pfy-sg-animedel-nt25-145-m", "pfy-sg-animedel-nt25-145-l", "pfy-sg-animedel-nt25-145-xl", "pfy-sg-animedel-nt26-145-s", "pfy-sg-animedel-nt26-145-m", "pfy-sg-animedel-nt26-145-l", "pfy-sg-animedel-nt26-145-xl", "pfy-sg-animedel-nt27-145-s", "pfy-sg-animedel-nt27-145-m", "pfy-sg-animedel-nt27-145-l", "pfy-sg-animedel-nt27-145-xl", "pfy-sg-animedel-nt28-145-s", "pfy-sg-animedel-nt28-145-m", "pfy-sg-animedel-nt28-145-l", "pfy-sg-animedel-nt28-145-xl", "pfy-sg-animedel-nt29-145-s", "pfy-sg-animedel-nt29-145-m", "pfy-sg-animedel-nt29-145-l", "pfy-sg-animedel-nt29-145-xl", "pfy-sg-animedel-nt30-145-s", "pfy-sg-animedel-nt30-145-m", "pfy-sg-animedel-nt30-145-l", "pfy-sg-animedel-nt30-145-xl", "pfy-sg-animedel-nt31-145-s", "pfy-sg-animedel-nt31-145-m", "pfy-sg-animedel-nt31-145-l", "pfy-sg-animedel-nt31-145-xl", "pfy-sg-animedel-nt32-145-s", "pfy-sg-animedel-nt32-145-m", "pfy-sg-animedel-nt32-145-l", "pfy-sg-animedel-nt32-145-xl", "pfy-sg-animedel-nt34-145-s", "pfy-sg-animedel-nt34-145-m", "pfy-sg-animedel-nt34-145-l", "pfy-sg-animedel-nt34-145-xl", "pfy-sg-animedel-nt35-145-s", "pfy-sg-animedel-nt35-145-m", "pfy-sg-animedel-nt35-145-l", "pfy-sg-animedel-nt35-145-xl", "pfy-sg-animedel-nt36-145-s", "pfy-sg-animedel-nt36-145-m", "pfy-sg-animedel-nt36-145-l", "pfy-sg-animedel-nt36-145-xl", "pfy-sg-animedel-nt37-145-s", "pfy-sg-animedel-nt37-145-m", "pfy-sg-animedel-nt37-145-l", "pfy-sg-animedel-nt37-145-xl", "pfy-sg-animedel-nt38-145-s", "pfy-sg-animedel-nt38-145-m", "pfy-sg-animedel-nt38-145-l", "pfy-sg-animedel-nt38-145-xl", "pfy-sg-animedel-nt39-145-s", "pfy-sg-animedel-nt39-145-m", "pfy-sg-animedel-nt39-145-l", "pfy-sg-animedel-nt39-145-xl", "pfy-sg-animedel-nt40-145-s", "pfy-sg-animedel-nt40-145-m", "pfy-sg-animedel-nt40-145-l", "pfy-sg-animedel-nt40-145-xl", "pfy-sg-animedel-nt41-145-s", "pfy-sg-animedel-nt41-145-m", "pfy-sg-animedel-nt41-145-l", "pfy-sg-animedel-nt41-145-xl", "pfy-sg-animedel-nt42-145-s", "pfy-sg-animedel-nt42-145-m", "pfy-sg-animedel-nt42-145-l", "pfy-sg-animedel-nt42-145-xl", "pfy-sg-animedel-nt43-145-s", "pfy-sg-animedel-nt43-145-m", "pfy-sg-animedel-nt43-145-l", "pfy-sg-animedel-nt43-145-xl", "pfy-sg-animedel-nt44-145-s", "pfy-sg-animedel-nt44-145-m", "pfy-sg-animedel-nt44-145-l", "pfy-sg-animedel-nt44-145-xl", "pfy-sg-animedel-nt45-145-s", "pfy-sg-animedel-nt45-145-m", "pfy-sg-animedel-nt45-145-l", "pfy-sg-animedel-nt45-145-xl", "pfy-sg-animedel-nt46-145-s", "pfy-sg-animedel-nt46-145-m", "pfy-sg-animedel-nt46-145-l", "pfy-sg-animedel-nt46-145-xl", "pfy-sg-animedel-nt47-145-s", "pfy-sg-animedel-nt47-145-m", "pfy-sg-animedel-nt47-145-l", "pfy-sg-animedel-nt47-145-xl", "pfy-sg-animedel-nt48-145-s", "pfy-sg-animedel-nt48-145-m", "pfy-sg-animedel-nt48-145-l", "pfy-sg-animedel-nt48-145-xl", "pfy-sg-animedel-nt49-145-s", "pfy-sg-animedel-nt49-145-m", "pfy-sg-animedel-nt49-145-l", "pfy-sg-animedel-nt49-145-xl", "pfy-sg-animedel-nt50-145-s", "pfy-sg-animedel-nt50-145-m", "pfy-sg-animedel-nt50-145-l", "pfy-sg-animedel-nt50-145-xl", "pfy-sg-animedel-nt51-145-s", "pfy-sg-animedel-nt51-145-m", "pfy-sg-animedel-nt51-145-l", "pfy-sg-animedel-nt51-145-xl", "pfy-sg-animedel-nt52-145-s", "pfy-sg-animedel-nt52-145-m", "pfy-sg-animedel-nt52-145-l", "pfy-sg-animedel-nt52-145-xl", "pfy-sg-animedel-nt53-145-s", "pfy-sg-animedel-nt53-145-m", "pfy-sg-animedel-nt53-145-l", "pfy-sg-animedel-nt53-145-xl", "pfy-sg-animedel-nt54-145-s", "pfy-sg-animedel-nt54-145-m", "pfy-sg-animedel-nt54-145-l", "pfy-sg-animedel-nt54-145-xl", "pfy-sg-animedel-nt55-145-s", "pfy-sg-animedel-nt55-145-m", "pfy-sg-animedel-nt55-145-l", "pfy-sg-animedel-nt55-145-xl", "pfy-sg-animedel-nt56-145-s", "pfy-sg-animedel-nt56-145-m", "pfy-sg-animedel-nt56-145-l", "pfy-sg-animedel-nt56-145-xl", "pfy-sg-animedel-nt57-145-s", "pfy-sg-animedel-nt57-145-m", "pfy-sg-animedel-nt57-145-l", "pfy-sg-animedel-nt57-145-xl", "pfy-sg-animedel-nt58-145-s", "pfy-sg-animedel-nt58-145-m", "pfy-sg-animedel-nt58-145-l", "pfy-sg-animedel-nt58-145-xl", "pfy-sg-animedel-nt59-145-s", "pfy-sg-animedel-nt59-145-m", "pfy-sg-animedel-nt59-145-l", "pfy-sg-animedel-nt59-145-xl", "pfy-sg-animedel-nt60-145-s", "pfy-sg-animedel-nt60-145-m", "pfy-sg-animedel-nt60-145-l", "pfy-sg-animedel-nt60-145-xl", "pfy-sg-animedel-nt61-145-s", "pfy-sg-animedel-nt61-145-m", "pfy-sg-animedel-nt61-145-l", "pfy-sg-animedel-nt61-145-xl", "pfy-sg-animedel-nt62-145-s", "pfy-sg-animedel-nt62-145-m", "pfy-sg-animedel-nt62-145-l", "pfy-sg-animedel-nt62-145-xl", "pfy-sg-animedel-nt63-145-s", "pfy-sg-animedel-nt63-145-m", "pfy-sg-animedel-nt63-145-l", "pfy-sg-animedel-nt63-145-xl", "pfy-sg-animedel-nt64-145-s", "pfy-sg-animedel-nt64-145-m", "pfy-sg-animedel-nt64-145-l", "pfy-sg-animedel-nt64-145-xl", "pfy-sg-animedel-nt65-145-s", "pfy-sg-animedel-nt65-145-m", "pfy-sg-animedel-nt65-145-l", "pfy-sg-animedel-nt65-145-xl", "pfy-sg-animedel-nt66-145-s", "pfy-sg-animedel-nt66-145-m", "pfy-sg-animedel-nt66-145-l", "pfy-sg-animedel-nt66-145-xl", "pfy-sg-animedel-nt67-145-s", "pfy-sg-animedel-nt67-145-m", "pfy-sg-animedel-nt67-145-l", "pfy-sg-animedel-nt67-145-xl", "pfy-sg-animedel-nt68-145-s", "pfy-sg-animedel-nt68-145-m", "pfy-sg-animedel-nt68-145-l", "pfy-sg-animedel-nt68-145-xl", "pfy-sg-animedel-nt69-145-s", "pfy-sg-animedel-nt69-145-m", "pfy-sg-animedel-nt69-145-l", "pfy-sg-animedel-nt69-145-xl", "pfy-sg-animedel-nt70-145-s", "pfy-sg-animedel-nt70-145-m", "pfy-sg-animedel-nt70-145-l", "pfy-sg-animedel-nt70-145-xl", "pfy-sg-animedel-nt71-145-s", "pfy-sg-animedel-nt71-145-m", "pfy-sg-animedel-nt71-145-l", "pfy-sg-animedel-nt71-145-xl", "pfy-sg-animedel-nt72-145-s", "pfy-sg-animedel-nt72-145-m", "pfy-sg-animedel-nt72-145-l", "pfy-sg-animedel-nt72-145-xl", "pfy-sg-animedel-nt73-145-s", "pfy-sg-animedel-nt73-145-m", "pfy-sg-animedel-nt73-145-l", "pfy-sg-animedel-nt73-145-xl", "pfy-sg-animedel-nt74-145-s", "pfy-sg-animedel-nt74-145-m", "pfy-sg-animedel-nt74-145-l", "pfy-sg-animedel-nt74-145-xl", "pfy-sg-animedel-nt75-145-s", "pfy-sg-animedel-nt75-145-m", "pfy-sg-animedel-nt75-145-l", "pfy-sg-animedel-nt75-145-xl", "pfy-sg-animedel-nt33-145-s", "pfy-sg-animedel-nt33-145-m", "pfy-sg-animedel-nt33-145-l", "pfy-sg-animedel-nt33-145-xl", "E56F2F51-DE05-49AB-8968-9AE77ED01465", "CJJJCWGY00087", "04B6F999-EC9F-4F35-B0AC-CC2885F8ADF9", "CJJJCWGY01769", "1423825087013982208", "CJCC1242562", "1598228276567355392", "CJJT1625352", "A619FBBF-F23E-4290-B6C8-3E9FAC227792", "CJJJJTFZ00792", "1659039459716894720", "CJGY1760270", "B6FFB024-6B6D-47E3-A3D4-3FD9926F2D73", "CJJJCWGY03039"]);
  function certified(item) { return !NORDIC_CERT_ONLY || [item.externalId, item.cjPid, item.id, item.sku].some(v => v != null && NORDIC_CERTIFIED.has(String(v))); }
  function storefrontItem() {
    return item => Boolean(item && item.image && certified(item));
  }

  /** One grid with every supplier (fixed order); only the very same product (supplier + id) is listed once. */
  function storefrontList() {
    const seen = new Set();
    const out = [];
    SOURCE_ORDER.forEach(key => {
      (window.nordicCatalogs[key] || []).forEach(item => {
        const k = key + "|" + String(item.externalId || item.id);
        if (seen.has(k)) return;
        seen.add(k);
        out.push(item);
      });
    });
    return groupPrintifySizes(out);
  }

  /* 2026-12-09 (Willy): one card per Printify garment. Printify rows are one per size (same printifyProductId, own
     printifyVariantId + signed quote). They are shown as ONE grid card; printify-sizes.js lets the customer choose
     size (and colour, if the same product has several) and puts the chosen size row itself in the cart, so checkout
     still sends that size's own variant and quote. The card has no quote of its own and can never be checked out. */
  const PFY_CARD_BASE = 6000000000000000;
  function pfyCardId(pid) { let h = 2166136261; const t = String(pid); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return PFY_CARD_BASE + h; }
  function pfySplit(name) {
    const noSize = String(name || "").replace(/\s+·\s+[^·]+$/, "");
    const at = noSize.lastIndexOf(" – ");
    return at > 0 ? { base: noSize.slice(0, at), color: noSize.slice(at + 3), noSize } : { base: noSize, color: "", noSize };
  }
  window.nordicPrintifyGroups = {};
  function groupPrintifySizes(list) {
    const byPid = new Map();
    list.forEach(item => {
      if (item && item.provider === "printify" && item.printifyProductId && item.size) {
        if (!byPid.has(item.printifyProductId)) byPid.set(item.printifyProductId, []);
        byPid.get(item.printifyProductId).push(item);
      }
    });
    const groups = {};
    const cardFor = new Map();
    byPid.forEach((rows, pid) => {
      if (rows.length < 2) return;
      rows.forEach(r => { r.pfsColor = pfySplit(r.name).color; });
      const colors = [];
      rows.forEach(r => { if (!colors.includes(r.pfsColor)) colors.push(r.pfsColor); });
      const first = rows[0];
      const parts = pfySplit(first.name);
      const id = pfyCardId(pid);
      const card = { ...first, id, name: colors.length > 1 ? parts.base : parts.noSize, quote: "", externalId: "pfy-card:" + pid, sku: "", size: "", pfyCard: true };
      groups[String(id)] = { id, pid, name: card.name, image: first.image, colors, rows };
      cardFor.set(pid, card);
    });
    window.nordicPrintifyGroups = groups;
    if (!cardFor.size) return list;
    const out = [];
    const placed = new Set();
    list.forEach(item => {
      const card = item && item.provider === "printify" && item.size ? cardFor.get(item.printifyProductId) : null;
      if (!card) { out.push(item); return; }
      if (placed.has(card.id)) return;
      placed.add(card.id);
      out.push(card);
    });
    /* add(cardId) from any other code path opens the size chooser instead of adding the card. */
    try {
      if (typeof add === "function" && !add.pfyWrapped) {
        const nativeAdd = add;
        const wrapped = function (id) {
          if (window.nordicPrintifyGroups[String(id)] && typeof window.nordicOpenSizePicker === "function") return window.nordicOpenSizePicker(id, { mode: "add" });
          if (window.nordicPrintifyGroups[String(id)]) return; /* never put the card itself in the cart */
          return nativeAdd.apply(this, arguments);
        };
        wrapped.pfyWrapped = true;
        window.nordicPrintifyNativeAdd = nativeAdd;
        window.add = wrapped;
      }
    } catch (_) {}
    return out;
  }

  function applyStorefront() {
    const list = withCrossCatalogFind(storefrontList());
    window.nordicActiveSupplier = "all";
    if (typeof products !== "undefined") {
      try { products = list; } catch (_) { window.products = list; }
    } else {
      window.products = list;
    }
    if (typeof data !== "undefined") {
      try {
        const toData = x => ({ id: x.id, n: x.name, c: x.cat, p: x.base, image: x.image, sku: x.sku, provider: x.provider, brand: x.brand });
        data = withCrossCatalogFind(list.map(toData), toData);
      } catch (_) {}
    }
    /* Keep the customer's chosen category filter while more products arrive (reset only if it no longer exists). */
    const cats = new Set(list.map(x => x.cat));
    if (typeof filter !== "undefined") { try { if (filter !== "All" && filter !== "Todos" && !cats.has(filter)) filter = "All"; } catch (_) {} }
    if (typeof f !== "undefined") { try { if (f !== "All" && !cats.has(f)) f = "All"; } catch (_) {} }
    if (typeof renderFilters === "function") renderFilters();
    else if (typeof rf === "function") rf();
    if (typeof renderProducts === "function") renderProducts();
    else if (typeof rp === "function") rp();
    if (typeof renderCart === "function") renderCart();
    else if (typeof rc === "function") rc();
    /* Re-apply a chosen sort order (commerce-runtime.js) to the appended products. */
    const sort = document.getElementById("nordicProductSort");
    if (sort && sort.value && sort.value !== "featured") sort.dispatchEvent(new Event("change"));
    setStatus("all · " + list.length, list.length > 0);
    try { window.dispatchEvent(new Event("nordic:catalog-updated")); } catch (_) {}
    return list;
  }

  window.setNordicSupplier = function () { return applyStorefront(); };

  window.loadNordicCatalog = async function (config) {
    const cfg = config || {};
    const category = cfg.category || "General";
    const query = cfg.query || "";
    const keep = storefrontItem();
    const loaders = {
      cj: cfg.cj === false ? Promise.resolve([]) : loadCjSelected(cfg), // store opted out of CJ: no request
      printify: loadPodCatalog("printify", category, query),
      gelato: loadPodCatalog("gelato", category, query),
      printful: loadPodCatalog("printful", category, query)
    };
    window.nordicCatalogs = { cj: [], printify: [], gelato: [], printful: [] };
    /* Render each supplier as soon as it answers (or falls back after its timeout). */
    const settle = key => loaders[key]
      .catch(() => [])
      .then(list => {
        window.nordicCatalogs[key] = (Array.isArray(list) ? list : [])
          .map(item => { const cat = stripSupplierWords(catLabel(item, key, cfg)) || (cfg.category || "Dyreutstyr"); return { ...item, cat, tag: cat }; })
          .filter(keep);
        applyStorefront();
      });
    const background = SOURCE_ORDER.filter(key => BACKGROUND_SOURCES.includes(key)).map(settle);
    /* Search, saved cart and checkout start once the fast sources are in; background sources are added later. */
    await Promise.allSettled(SOURCE_ORDER.filter(key => !BACKGROUND_SOURCES.includes(key)).map(settle));
    const active = applyStorefront();
    window.nordicCatalogReady = true;
    try { window.dispatchEvent(new Event("nordic:catalog-ready")); } catch (_) {}
    if (!active.length) setStatus("local catalog, suppliers pending", false);
    Promise.allSettled(background).then(() => {
      applyStorefront();
      window.nordicCatalogComplete = true;
      try { window.dispatchEvent(new Event("nordic:catalog-complete")); } catch (_) {}
    });
    return active;
  };

  /* Kept for compatibility with older pages; supplier sourcing status is internal and no longer shown. */
  window.showGermanDropStatus = function () {};
})();
