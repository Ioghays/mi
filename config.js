// Порожній SUPABASE_URL = локальний демо-режим (дані тільки на цьому пристрої).
export const CONFIG = {
  SUPABASE_URL: "https://mctajkpianlksjrutuyd.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1jdGFqa3BpYW5sa3NqcnV0dXlkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5NzU0NDIsImV4cCI6MjExMzU1MTQ0Mn0.8anXy3vj5kkU7t6hFtlb8nqDF2PnpgLHJJrOOXzRD7Y",
  // email акаунта в Supabase -> хто це
  USERS: {
    "artur@mi.app": "artur",
    "tanya@mi.app": "tanya",
  },
  START_DATE: "2025-04-02", // день 1
  // Публічний VAPID-ключ для push (npx web-push generate-vapid-keys); приватний — у секретах функції notify.
  VAPID_PUBLIC_KEY: "BNmyRf2KcFaEO6F9u00asxmJ5FRAZww9jwmTlhLlDdFomKTJ49f_BCAruICCBS2_AIl-nxzn0JYWwgGtUkLxPNw",
};
