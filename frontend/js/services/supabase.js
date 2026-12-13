const supabaseURL = "https://dwztggiwtgrfwqkvtdlj.supabase.co";
const supabaseKey = "sb_publishable_5Oz_p0Mj8eaaz5_RdWwDog_IxOXipiz";
// Use the publishable/anon key here. Never use the service_role key.

window.sb = window.supabase.createClient(supabaseURL, supabaseKey);