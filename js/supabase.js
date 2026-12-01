// EstatePro - Supabase Connection

const SUPABASE_URL = "https://jjaccycswymcrxopqsff.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_UOL2zEtJyblMxlC83Idq6w_jw7FV20c";

window.supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

console.log("EstatePro Supabase connection initialized.");
