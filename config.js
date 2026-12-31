/* Settings for the connection to Supabase.
   Find both values in Supabase > Project Settings > API.
   The "anon public" key is MEANT to be public: the security rules in
   supabase-setup.sql are what protect the data.
   NEVER paste the "service_role" key here. */
window.SITE_CONFIG = {
  
  SUPABASE_URL: 'https://kfsanflguruiincnmwrl.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtmc2FuZmxndXJ1aWluY25td3JsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg2OTgwNTUsImV4cCI6MjExNDI3NDA1NX0.-CR2IRJ2UIFM7C16l33hV_Ni364ezPJEw4J23KJiESc'
};
